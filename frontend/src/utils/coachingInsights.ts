import type { ExerciseTrend } from "./exerciseTrends";
import type { TrainingConsistencyStats } from "./trainingConsistency";

export type CoachingInsightType =
  | "record"
  | "improvement"
  | "consistency"
  | "observation";

export interface CoachingInsight {
  id: string;
  type: CoachingInsightType;
  title: string;
  message: string;
}

export function generateCoachingInsights(
  trends: ExerciseTrend[],
  consistency: TrainingConsistencyStats | null,
): CoachingInsight[] {
  const insights: CoachingInsight[] = [];

  // Weekly training feedback
  if (consistency) {
    if (consistency.currentGoalMet) {
      insights.push({
        id: "weekly-goal-met",
        type: "consistency",
        title: "Weekly goal reached",
        message:
          `You've completed ${consistency.currentWeekWorkouts} ` +
          `workouts against your weekly goal of ` +
          `${consistency.weeklyGoal}.`,
      });
    } else {
      insights.push({
        id: "weekly-goal-progress",
        type: "consistency",
        title: "Weekly training progress",
        message:
          `You've completed ${consistency.currentWeekWorkouts} ` +
          `of your ${consistency.weeklyGoal} planned weekly ` +
          `workouts. ${consistency.remainingWorkouts} more ` +
          `to reach your goal.`,
      });
    }

    if (consistency.streakWeeks >= 2) {
      insights.push({
        id: "weekly-streak",
        type: "consistency",
        title: "Consistent training",
        message:
          `You've met your weekly workout target for ` +
          `${consistency.streakWeeks} consecutive weeks.`,
      });
    }
  }

  // Exercise performance feedback
  for (const trend of trends) {
    if (trend.sessions.length < 2) {
      continue;
    }

    const latest =
      trend.sessions[trend.sessions.length - 1];

    const earlierSessions = trend.sessions.slice(0, -1);

    const previousBestReps = Math.max(
      ...earlierSessions.map(
        (session) => session.bestSetReps,
      ),
    );

    if (latest.bestSetReps > previousBestReps) {
      insights.push({
        id: `${trend.exerciseName}-reps-record`,
        type: "record",
        title: `${trend.exerciseName}: New rep record`,
        message:
          `Your latest completed session recorded ` +
          `${latest.bestSetReps} reps in one set, ` +
          `exceeding your previous best of ` +
          `${previousBestReps}.`,
      });
    } else if (
      trend.latestRepsChange !== null &&
      trend.latestRepsChange > 0
    ) {
      insights.push({
        id: `${trend.exerciseName}-reps-improved`,
        type: "improvement",
        title: `${trend.exerciseName}: More reps`,
        message:
          `Your best set increased by ` +
          `${trend.latestRepsChange} reps compared ` +
          `with your previous session.`,
      });
    } else if (trend.latestRepsChange === 0) {
      insights.push({
        id: `${trend.exerciseName}-reps-steady`,
        type: "observation",
        title: `${trend.exerciseName}: Reps unchanged`,
        message:
          `Your best set matched the previous ` +
          `session at ${latest.bestSetReps} reps.`,
      });
    } else if (
      trend.latestRepsChange !== null &&
      trend.latestRepsChange < 0
    ) {
      insights.push({
        id: `${trend.exerciseName}-reps-lower`,
        type: "observation",
        title: `${trend.exerciseName}: Lower rep count`,
        message:
          `Your latest best set was ` +
          `${Math.abs(trend.latestRepsChange)} reps ` +
          `below your previous session. Session-to-session ` +
          `variation does not necessarily indicate a ` +
          `decline in fitness.`,
      });
    }

    // A new highest recorded external weight
    const latestWeight = latest.maxWeightKg;

    const previousWeights = earlierSessions
      .map((session) => session.maxWeightKg)
      .filter((weight): weight is number =>
        weight !== null
      );

    if (
      latestWeight !== null &&
      previousWeights.length > 0 &&
      latestWeight > Math.max(...previousWeights)
    ) {
      insights.push({
        id: `${trend.exerciseName}-weight-record`,
        type: "record",
        title: `${trend.exerciseName}: New weight record`,
        message:
          `You recorded ${latestWeight} kg, ` +
          `exceeding your previous highest recorded ` +
          `load of ${Math.max(...previousWeights)} kg.`,
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      id: "not-enough-data",
      type: "observation",
      title: "Keep recording your workouts",
      message:
        "Complete workouts and log exercise sets " +
        "to unlock more personalized performance insights.",
    });
  }

  // Keep the summary manageable.
  return insights.slice(0, 8);
}
