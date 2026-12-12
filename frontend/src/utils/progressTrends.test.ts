
import { describe, expect, it } from "vitest";

import type { SessionWithLogs } from "./progressStats";
import {
  calculateDailyProgress,
  getUtcWeekStart,
} from "./progressTrends";

function workout(
  startedAt: string,
  sets: [reps: number, weight: string | null][] = [],
  status: SessionWithLogs["session"]["status"] = "completed",
): SessionWithLogs {
  return {
    session: {
      id: startedAt,
      user_id: "user-1",
      workout_plan_id: null,
      started_at: startedAt,
      ended_at:
        status === "in_progress"
          ? null
          : new Date(
              Date.parse(startedAt) + 30 * 60_000,
            ).toISOString(),
      status,
    },
    logs: sets.map(([reps, weight], index) => ({
      id: `${startedAt}-${index}`,
      workout_session_id: startedAt,
      exercise_name: "Squat",
      exercise_order: 1,
      set_number: index + 1,
      reps_completed: reps,
      weight_kg: weight,
    })),
  };
}

describe("calculateDailyProgress", () => {
  function sessionAt(day: number, hour: number, minute: number) {
    const end = new Date(2026, 11, day, hour, minute);
    return workout(new Date(end.getTime() - 30 * 60_000).toISOString(), [[5, "12.50"]]);
  }

  it("combines workouts on the same day and separates adjacent days in order", () => {
    const result = calculateDailyProgress([
      sessionAt(12, 18, 0),
      sessionAt(11, 23, 59),
      sessionAt(12, 0, 0),
    ]);
    expect(result).toEqual([
      { date: "2026-12-11", completedWorkouts: 1, totalSets: 1, weightVolumeKg: 62.5 },
      { date: "2026-12-12", completedWorkouts: 2, totalSets: 2, weightVolumeKg: 125 },
    ]);
  });

  it("uses the completion day for a workout that starts before midnight", () => {
    expect(calculateDailyProgress([sessionAt(12, 0, 10)])[0].date).toBe("2026-12-12");
  });

  it("returns no bars without sessions", () => {
    expect(calculateDailyProgress([])).toEqual([]);
  });

  it.each(["in_progress", "abandoned"] as const)("excludes %s sessions", (status) => {
    expect(calculateDailyProgress([workout("2026-12-12T12:00:00Z", [[5, "20"]], status)])).toEqual([]);
  });

  it.each([null, "invalid"])("ignores unusable completion timestamps: %s", (value) => {
    const session = sessionAt(12, 12, 0);
    session.session.ended_at = value;
    expect(calculateDailyProgress([session])).toEqual([]);
  });

  it("counts bodyweight sets without adding volume", () => {
    const [day] = calculateDailyProgress([workout("2026-12-12T12:00:00Z", [[10, null], [12, null]])]);
    expect(day.totalSets).toBe(2);
    expect(day.weightVolumeKg).toBe(0);
  });

  it("sums decimal weights times repetitions", () => {
    const [day] = calculateDailyProgress([workout("2026-12-12T12:00:00Z", [[3, "0.10"], [2, "12.37"]])]);
    expect(day.weightVolumeKg).toBe(25.04);
  });
});

describe("getUtcWeekStart", () => {
  it.each([
    ["2025-01-05T00:00:00Z", "2024-12-30"],
    ["2025-01-05T23:59:59Z", "2024-12-30"],
    ["2025-01-06T00:00:00Z", "2025-01-06"],
    ["2025-01-06T23:59:59Z", "2025-01-06"],
    ["2025-01-06T00:30:00+01:00", "2024-12-30"],
    ["2025-01-05T23:30:00-01:00", "2025-01-06"],
  ])("maps %s to Monday %s", (timestamp, monday) => {
    expect(getUtcWeekStart(timestamp)).toBe(monday);
  });

  it("throws an error for invalid timestamps", () => {
    expect(() => getUtcWeekStart("invalid-date")).toThrow(
      "Invalid workout timestamp",
    );
  });
});
