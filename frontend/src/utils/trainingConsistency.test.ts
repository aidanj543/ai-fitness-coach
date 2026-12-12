import { describe, expect, it } from "vitest";
import type { WorkoutSessionResponse } from "../types/workoutSession";
import { calculateTrainingConsistency } from "./trainingConsistency";

const NOW = new Date("2026-12-12T12:00:00Z");

function completedSession(
  id: string,
  completedAt: string,
  status: WorkoutSessionResponse["status"] = "completed",
): WorkoutSessionResponse {
  return {
    id,
    user_id: "user-1",
    workout_plan_id: null,
    started_at: completedAt,
    ended_at: status === "in_progress" ? null : completedAt,
    status,
  };
}

describe("calculateTrainingConsistency", () => {
  it("calculates current weekly goal progress", () => {
    const sessions = [
      completedSession("1", "2026-12-08T12:00:00Z"),
      completedSession("2", "2026-12-10T12:00:00Z"),
    ];

    const result = calculateTrainingConsistency(
      sessions,
      3,
      NOW,
    );

    expect(result.currentWeekWorkouts).toBe(2);
    expect(result.remainingWorkouts).toBe(1);
    expect(result.completionPercentage).toBe(67);
    expect(result.currentGoalMet).toBe(false);
  });

  it("caps progress at 100 percent", () => {
    const sessions = Array.from(
      { length: 4 },
      (_, index) =>
        completedSession(
          String(index),
          "2026-12-09T12:00:00Z",
        ),
    );

    const result = calculateTrainingConsistency(
      sessions,
      3,
      NOW,
    );

    expect(result.currentWeekWorkouts).toBe(4);
    expect(result.completionPercentage).toBe(100);
    expect(result.remainingWorkouts).toBe(0);
    expect(result.currentGoalMet).toBe(true);
  });

  it("ignores abandoned and unfinished sessions", () => {
    const sessions = [
      completedSession("1", "2026-12-08T12:00:00Z"),
      completedSession(
        "2",
        "2026-12-09T12:00:00Z",
        "abandoned",
      ),
      completedSession(
        "3",
        "2026-12-10T12:00:00Z",
        "in_progress",
      ),
    ];

    const result = calculateTrainingConsistency(
      sessions,
      3,
      NOW,
    );

    expect(result.currentWeekWorkouts).toBe(1);
  });

  it("includes weeks with no completed workouts", () => {
    const result = calculateTrainingConsistency(
      [],
      3,
      NOW,
    );

    expect(result.weeks).toHaveLength(4);
    expect(
      result.weeks.every(
        (week) => week.completedWorkouts === 0,
      ),
    ).toBe(true);
  });

  it("calculates consecutive goal-met weeks", () => {
    const sessions = [
      completedSession("1", "2026-11-25T12:00:00Z"),
      completedSession("2", "2026-11-26T12:00:00Z"),
      completedSession("3", "2026-12-02T12:00:00Z"),
      completedSession("4", "2026-12-03T12:00:00Z"),
    ];

    const result = calculateTrainingConsistency(
      sessions,
      2,
      NOW,
    );

    expect(result.streakWeeks).toBe(2);
    expect(result.currentWeekWorkouts).toBe(0);
  });

  it("uses completion date at UTC week boundaries", () => {
    const sessions = [
      completedSession("1", "2026-12-07T00:30:00Z"),
      completedSession("2", "2026-12-06T23:30:00Z"),
    ];

    const result = calculateTrainingConsistency(
      sessions,
      2,
      NOW,
    );

    expect(result.currentWeekWorkouts).toBe(1);
    expect(
      result.weeks.find(
        (week) => week.weekStart === "2026-11-30",
      )?.completedWorkouts,
    ).toBe(1);
  });

  it("does not count future-dated completions", () => {
    const result = calculateTrainingConsistency(
      [
        completedSession(
          "future",
          "2026-12-12T13:00:00Z",
        ),
      ],
      3,
      NOW,
    );

    expect(result.currentWeekWorkouts).toBe(0);
  });

  it("rejects invalid goals", () => {
    expect(() =>
      calculateTrainingConsistency([], 0, NOW),
    ).toThrow();

    expect(() =>
      calculateTrainingConsistency([], 8, NOW),
    ).toThrow();
  });
});
