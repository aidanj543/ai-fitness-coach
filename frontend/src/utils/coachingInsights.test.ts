import { describe, expect, it } from "vitest";

import type { ExerciseTrend } from "./exerciseTrends";
import type { TrainingConsistencyStats } from "./trainingConsistency";

import { generateCoachingInsights } from "./coachingInsights";

function makeTrend(
  reps: number[],
  weights: (number | null)[] = reps.map(() => null),
): ExerciseTrend {
  const sessions = reps.map((bestSetReps, index) => ({
    sessionId: `session-${index}`,
    completedAt: `2026-12-${String(index + 1).padStart(2, "0")}T12:00:00Z`,
    bestSetReps,
    maxWeightKg: weights[index] ?? null,
    totalSets: 1,
    totalReps: bestSetReps,
  }));

  const latest = sessions[sessions.length - 1];
  const previous = sessions[sessions.length - 2];

  const recordedWeights = weights.filter(
    (weight): weight is number => weight !== null,
  );

  return {
    exerciseName: "Bodyweight Squat",
    sessions,
    personalBestReps: Math.max(...reps),
    personalBestWeightKg:
      recordedWeights.length > 0
        ? Math.max(...recordedWeights)
        : null,
    latestRepsChange: previous
      ? latest.bestSetReps - previous.bestSetReps
      : null,
    latestWeightChangeKg:
      previous &&
      latest.maxWeightKg !== null &&
      previous.maxWeightKg !== null
        ? latest.maxWeightKg - previous.maxWeightKg
        : null,
  };
}

const consistency: TrainingConsistencyStats = {
  weeklyGoal: 3,
  currentWeekWorkouts: 2,
  remainingWorkouts: 1,
  completionPercentage: 67,
  currentGoalMet: false,
  streakWeeks: 0,
  weeks: [],
};

describe("generateCoachingInsights", () => {
  it("recognizes a new repetition record", () => {
    const result = generateCoachingInsights(
      [makeTrend([10, 12, 15])],
      null,
    );

    expect(
      result.some(
        (insight) => insight.id === "Bodyweight Squat-reps-record",
      ),
    ).toBe(true);
  });

  it("does not announce a record for ordinary improvement", () => {
    const result = generateCoachingInsights(
      [makeTrend([12, 16, 14, 15])],
      null,
    );

    expect(
      result.some(
        (insight) => insight.type === "record",
      ),
    ).toBe(false);

    expect(
      result.some(
        (insight) => insight.type === "improvement",
      ),
    ).toBe(true);
  });

  it("recognizes unchanged repetitions", () => {
    const result = generateCoachingInsights(
      [makeTrend([12, 12])],
      null,
    );

    expect(
      result.some(
        (insight) => insight.title.includes("Reps unchanged"),
      ),
    ).toBe(true);
  });

  it("recognizes a new weight record", () => {
    const result = generateCoachingInsights(
      [makeTrend([8, 8], [10, 12.5])],
      null,
    );

    expect(
      result.some(
        (insight) => insight.id === "Bodyweight Squat-weight-record",
      ),
    ).toBe(true);
  });

  it("does not invent weight records when no weight was logged", () => {
    const result = generateCoachingInsights(
      [makeTrend([10, 12])],
      null,
    );

    expect(
      result.some(
        (insight) => insight.id.endsWith("-weight-record"),
      ),
    ).toBe(false);
  });

  it("reports weekly goal progress", () => {
    const result = generateCoachingInsights([], consistency);

    expect(result[0].title).toBe("Weekly training progress");
    expect(result[0].message).toContain("1 more");
  });

  it("recognizes a completed weekly goal", () => {
    const result = generateCoachingInsights([], {
      ...consistency,
      currentWeekWorkouts: 3,
      remainingWorkouts: 0,
      completionPercentage: 100,
      currentGoalMet: true,
    });

    expect(result[0].title).toBe("Weekly goal reached");
  });

  it("does not claim fitness declined after fewer reps", () => {
    const result = generateCoachingInsights(
      [makeTrend([14, 10])],
      null,
    );

    const message = result[0].message;

    expect(message).toContain("variation");
    expect(message).not.toContain("weaker");
  });

  it("provides guidance when no data exists", () => {
    const result = generateCoachingInsights([], null);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("not-enough-data");
  });

  it("limits the number of insights", () => {
    const trends = Array.from({ length: 12 }, (_, index) => ({
      ...makeTrend([10, 12]),
      exerciseName: `Exercise ${index}`,
    }));

    const result = generateCoachingInsights(trends, consistency);

    expect(result.length).toBeLessThanOrEqual(8);
  });
});
