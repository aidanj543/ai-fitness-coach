import { describe, expect, it } from "vitest";

import type { SessionWithLogs } from "./progressStats";
import { calculateExercisePerformance } from "./exercisePerformance";

const workouts: SessionWithLogs[] = [
  {
    session: {
      id: "session-1",
      user_id: "user-1",
      workout_plan_id: null,
      started_at: "2026-12-01T10:00:00Z",
      ended_at: "2026-12-01T10:30:00Z",
      status: "completed",
    },
    logs: [
      {
        id: "log-1",
        workout_session_id: "session-1",
        exercise_name: "Bodyweight Squat",
        exercise_order: 1,
        set_number: 1,
        reps_completed: 10,
        weight_kg: null,
      },
      {
        id: "log-2",
        workout_session_id: "session-1",
        exercise_name: "Bodyweight Squat",
        exercise_order: 1,
        set_number: 2,
        reps_completed: 12,
        weight_kg: null,
      },
    ],
  },
  {
    session: {
      id: "session-2",
      user_id: "user-1",
      workout_plan_id: null,
      started_at: "2026-12-05T10:00:00Z",
      ended_at: "2026-12-05T10:30:00Z",
      status: "completed",
    },
    logs: [
      {
        id: "log-3",
        workout_session_id: "session-2",
        exercise_name: "Bodyweight Squat",
        exercise_order: 1,
        set_number: 1,
        reps_completed: 14,
        weight_kg: null,
      },
    ],
  },
];

describe("calculateExercisePerformance", () => {
  it("aggregates completed workout performance", () => {
    const result = calculateExercisePerformance(workouts);

    expect(result).toEqual([
      {
        exerciseName: "Bodyweight Squat",
        totalSets: 3,
        totalReps: 36,
        bestSetReps: 14,
        maxWeightKg: null,
        sessionsPerformed: 2,
      },
    ]);
  });

  it("does not count in-progress workouts", () => {
    const unfinished: SessionWithLogs = {
      session: {
        ...workouts[0].session,
        id: "unfinished",
        status: "in_progress",
        ended_at: null,
      },
      logs: workouts[0].logs,
    };

    expect(
      calculateExercisePerformance([unfinished]),
    ).toEqual([]);
  });

  it("handles empty history", () => {
    expect(calculateExercisePerformance([])).toEqual([]);
  });

  it("counts a zero-rep set without adding repetitions", () => {
    const modified = structuredClone(workouts);
    modified[0].logs[0].reps_completed = 0;

    const result = calculateExercisePerformance(modified);

    expect(result[0].totalSets).toBe(3);
    expect(result[0].totalReps).toBe(26);
    expect(result[0].sessionsPerformed).toBe(2);
  });

  it("tracks the highest recorded external weight", () => {
    const modified = structuredClone(workouts);
    modified[0].logs[0].weight_kg = "10.00";
    modified[0].logs[1].weight_kg = "12.50";

    const result = calculateExercisePerformance(modified);

    expect(result[0].maxWeightKg).toBe(12.5);
  });
});
