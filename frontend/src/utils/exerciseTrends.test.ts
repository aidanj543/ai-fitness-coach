import { describe, expect, it } from "vitest";

import type { SessionWithLogs } from "./progressStats";
import { calculateExerciseTrends } from "./exerciseTrends";

function makeSession(
  id: string,
  date: string,
  reps: number[],
  weights: (string | null)[],
  status: "completed" | "in_progress" = "completed",
): SessionWithLogs {
  return {
    session: {
      id,
      user_id: "user-1",
      workout_plan_id: null,
      started_at: date,
      ended_at: status === "completed" ? date : null,
      status,
    },
    logs: reps.map((count, index) => ({
      id: `${id}-log-${index}`,
      workout_session_id: id,
      exercise_name: "Bodyweight Squat",
      exercise_order: 1,
      set_number: index + 1,
      reps_completed: count,
      weight_kg: weights[index],
    })),
  };
}

describe("calculateExerciseTrends", () => {
  const history = [
    makeSession(
      "second",
      "2026-12-08T12:00:00Z",
      [14, 12],
      ["12.50", "10.00"],
    ),
    makeSession(
      "first",
      "2026-12-01T12:00:00Z",
      [10, 12],
      ["10.00", "10.00"],
    ),
  ];

  it("calculates personal records", () => {
    const [trend] = calculateExerciseTrends(history);

    expect(trend.personalBestReps).toBe(14);
    expect(trend.personalBestWeightKg).toBe(12.5);
  });

  it("compares the two latest sessions", () => {
    const [trend] = calculateExerciseTrends(history);

    expect(trend.latestRepsChange).toBe(2);
    expect(trend.latestWeightChangeKg).toBe(2.5);
  });

  it("sorts sessions chronologically", () => {
    const [trend] = calculateExerciseTrends(history);

    expect(trend.sessions.map((s) => s.sessionId)).toEqual([
      "first",
      "second",
    ]);
  });

  it("does not include unfinished sessions", () => {
    const unfinished = makeSession(
      "unfinished",
      "2026-12-10T12:00:00Z",
      [30],
      ["50.00"],
      "in_progress",
    );

    const [trend] = calculateExerciseTrends([
      ...history,
      unfinished,
    ]);

    expect(trend.sessions).toHaveLength(2);
    expect(trend.personalBestReps).toBe(14);
  });

  it("handles a single session", () => {
    const [trend] = calculateExerciseTrends([history[0]]);

    expect(trend.latestRepsChange).toBeNull();
    expect(trend.latestWeightChangeKg).toBeNull();
  });

  it("does not invent missing weight data", () => {
    const noWeights = [
      makeSession(
        "one",
        "2026-12-01T12:00:00Z",
        [10],
        [null],
      ),
      makeSession(
        "two",
        "2026-12-08T12:00:00Z",
        [12],
        [null],
      ),
    ];

    const [trend] = calculateExerciseTrends(noWeights);

    expect(trend.personalBestWeightKg).toBeNull();
    expect(trend.latestWeightChangeKg).toBeNull();
  });

  it("keeps zero-rep attempts in the history", () => {
    const [trend] = calculateExerciseTrends([
      makeSession(
        "zero",
        "2026-12-01T12:00:00Z",
        [0],
        [null],
      ),
    ]);

    expect(trend.sessions[0].totalSets).toBe(1);
    expect(trend.sessions[0].totalReps).toBe(0);
  });

  it("returns no trends for empty history", () => {
    expect(calculateExerciseTrends([])).toEqual([]);
  });
});
