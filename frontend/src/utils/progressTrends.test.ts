
import { describe, expect, it } from "vitest";

import type { SessionWithLogs } from "./progressStats";
import {
  calculateWeeklyProgress,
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

describe("calculateWeeklyProgress", () => {
  it("returns an empty trend for no sessions", () => {
    expect(calculateWeeklyProgress([])).toEqual([]);
  });

  it("returns one entry for a completed session", () => {
    expect(
      calculateWeeklyProgress([
        workout("2025-01-08T12:00:00Z"),
      ]),
    ).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-08T12:30:00.000Z"],
        completedWorkouts: 1,
        totalSets: 0,
        weightVolumeKg: 0,
      },
    ]);
  });

  it("groups completed sessions from the same week", () => {
    const sessions = [
      workout("2025-01-06T12:00:00Z", [[5, "20.00"]]),
      workout("2025-01-12T12:00:00Z", [[4, "30.00"]]),
    ];

    expect(calculateWeeklyProgress(sessions)).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T12:30:00.000Z", "2025-01-12T12:30:00.000Z"],
        completedWorkouts: 2,
        totalSets: 2,
        weightVolumeKg: 220,
      },
    ]);
  });

  it("keeps sessions from different weeks separate", () => {
    const sessions = [
      workout("2025-01-06T12:00:00Z"),
      workout("2025-01-20T12:00:00Z"),
    ];

    expect(calculateWeeklyProgress(sessions)).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T12:30:00.000Z"],
        completedWorkouts: 1,
        totalSets: 0,
        weightVolumeKg: 0,
      },
      {
        weekStart: "2025-01-20",
        completedAt: ["2025-01-20T12:30:00.000Z"],
        completedWorkouts: 1,
        totalSets: 0,
        weightVolumeKg: 0,
      },
    ]);
  });

  it.each(["in_progress", "abandoned"] as const)(
    "excludes %s sessions and their logs",
    (status) => {
      const sessions = [
        workout("2025-01-06T12:00:00Z"),
        workout(
          "2025-01-07T12:00:00Z",
          [[8, "50.00"]],
          status,
        ),
        workout(
          "2025-01-13T12:00:00Z",
          [[8, "50.00"]],
          status,
        ),
      ];

      expect(calculateWeeklyProgress(sessions)).toEqual([
        {
          weekStart: "2025-01-06",
          completedAt: ["2025-01-06T12:30:00.000Z"],
          completedWorkouts: 1,
          totalSets: 0,
          weightVolumeKg: 0,
        },
      ]);
    },
  );

  it("counts bodyweight sets with zero weight volume", () => {
    const sessions = [
      workout("2025-01-06T12:00:00Z", [
        [10, null],
        [12, null],
      ]),
    ];

    expect(calculateWeeklyProgress(sessions)).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T12:30:00.000Z"],
        completedWorkouts: 1,
        totalSets: 2,
        weightVolumeKg: 0,
      },
    ]);
  });

  it("sums reps times decimal weight", () => {
    const sessions = [
      workout("2025-01-06T12:00:00Z", [
        [3, "0.10"],
        [2, "12.37"],
      ]),
    ];

    expect(calculateWeeklyProgress(sessions)).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T12:30:00.000Z"],
        completedWorkouts: 1,
        totalSets: 2,
        weightVolumeKg: 25.04,
      },
    ]);
  });

  it("groups workouts by completion date across weeks", () => {
    // Starts Sunday, finishes Monday.
    const session = workout("2025-01-05T23:50:00Z", [
      [10, "20.00"],
    ]);

    session.session.ended_at = "2025-01-06T00:20:00Z";

    expect(calculateWeeklyProgress([session])).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T00:20:00Z"],
        completedWorkouts: 1,
        totalSets: 1,
        weightVolumeKg: 200,
      },
    ]);
  });

  it("groups sessions near midnight by completion time in UTC", () => {
    const sessions = [
      // Starts Sunday UTC, finishes Monday UTC.
      workout("2025-01-06T00:59:59+01:00", [
        [5, "20.00"],
      ]),

      // Starts Monday UTC, finishes Monday UTC.
      workout("2025-01-05T19:00:00-05:00", [
        [4, "30.00"],
      ]),
    ];

    expect(calculateWeeklyProgress(sessions)).toEqual([
      {
        weekStart: "2025-01-06",
        completedAt: ["2025-01-06T00:29:59.000Z", "2025-01-06T00:30:00.000Z"],
        completedWorkouts: 2,
        totalSets: 2,
        weightVolumeKg: 220,
      },
    ]);
  });

  it("excludes completed sessions without an end timestamp", () => {
    const session = workout("2025-01-06T12:00:00Z");

    session.session.ended_at = null;

    expect(calculateWeeklyProgress([session])).toEqual([]);
  });

  it("returns weeks in chronological order", () => {
    const sessions = [
      workout("2025-01-21T12:00:00Z"),
      workout("2025-01-07T12:00:00Z"),
      workout("2025-01-14T12:00:00Z"),
    ];

    expect(
      calculateWeeklyProgress(sessions).map(
        ({ weekStart }) => weekStart,
      ),
    ).toEqual([
      "2025-01-06",
      "2025-01-13",
      "2025-01-20",
    ]);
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
