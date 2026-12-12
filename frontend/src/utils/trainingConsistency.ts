import type { WorkoutSessionResponse } from "../types/workoutSession";
import { getUtcWeekStart } from "./progressTrends";

export interface ConsistencyWeek {
  weekStart: string;
  completedWorkouts: number;
  goalMet: boolean;
}

export interface TrainingConsistencyStats {
  weeklyGoal: number;
  currentWeekWorkouts: number;
  remainingWorkouts: number;
  completionPercentage: number;
  currentGoalMet: boolean;
  streakWeeks: number;
  weeks: ConsistencyWeek[];
}

export function calculateTrainingConsistency(
  sessions: WorkoutSessionResponse[],
  weeklyGoal: number,
  now: Date = new Date(),
): TrainingConsistencyStats {
  if (!Number.isInteger(weeklyGoal) || weeklyGoal < 1 || weeklyGoal > 7) {
    throw new Error("Weekly goal must be between 1 and 7");
  }

  const currentWeek = getUtcWeekStart(now.toISOString());
  const currentStart = Date.parse(`${currentWeek}T00:00:00Z`);

  const counts = new Map<string, number>();

  for (const session of sessions) {
    if (
      session.status !== "completed" ||
      session.ended_at === null
    ) {
      continue;
    }

    const completedAt = Date.parse(session.ended_at);
    if (!Number.isFinite(completedAt) || completedAt > now.getTime()) {
      continue;
    }

    const weekStart = getUtcWeekStart(session.ended_at);
    counts.set(weekStart, (counts.get(weekStart) ?? 0) + 1);
  }

  // Four calendar weeks, including the current week.
  const weeks: ConsistencyWeek[] = [];

  for (let offset = 3; offset >= 0; offset--) {
    const start = new Date(
      currentStart - offset * 7 * 24 * 60 * 60 * 1000,
    );

    const weekStart = start.toISOString().slice(0, 10);
    const completedWorkouts = counts.get(weekStart) ?? 0;

    weeks.push({
      weekStart,
      completedWorkouts,
      goalMet: completedWorkouts >= weeklyGoal,
    });
  }

  const currentWeekWorkouts = counts.get(currentWeek) ?? 0;

  // Count consecutive goal-met weeks. The current week
  // only contributes if its goal has already been met.
  let streakWeeks = 0;
  let offset = currentWeekWorkouts >= weeklyGoal ? 0 : 1;

  while (true) {
    const start = new Date(
      currentStart - offset * 7 * 24 * 60 * 60 * 1000,
    );
    const key = start.toISOString().slice(0, 10);

    if ((counts.get(key) ?? 0) < weeklyGoal) break;

    streakWeeks += 1;
    offset += 1;
  }

  return {
    weeklyGoal,
    currentWeekWorkouts,
    remainingWorkouts: Math.max(
      0,
      weeklyGoal - currentWeekWorkouts,
    ),
    completionPercentage: Math.min(
      100,
      Math.round((currentWeekWorkouts / weeklyGoal) * 100),
    ),
    currentGoalMet: currentWeekWorkouts >= weeklyGoal,
    streakWeeks,
    weeks,
  };
}
