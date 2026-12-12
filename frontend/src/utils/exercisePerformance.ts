import type { SessionWithLogs } from "./progressStats";

export interface ExercisePerformance {
  exerciseName: string;
  totalSets: number;
  totalReps: number;
  bestSetReps: number;
  maxWeightKg: number | null;
  sessionsPerformed: number;
}

export function calculateExercisePerformance(
  sessions: SessionWithLogs[],
): ExercisePerformance[] {
  const performance = new Map<
    string,
    ExercisePerformance
  >();

  for (const { session, logs } of sessions) {
    if (session.status !== "completed") {
      continue;
    }

    const exercisesInSession = new Set<string>();

    for (const log of logs) {
      const name = log.exercise_name.trim();

      if (!name) continue;

      let exercise = performance.get(name);

      if (!exercise) {
        exercise = {
          exerciseName: name,
          totalSets: 0,
          totalReps: 0,
          bestSetReps: 0,
          maxWeightKg: null,
          sessionsPerformed: 0,
        };

        performance.set(name, exercise);
      }

      exercise.totalSets += 1;
      exercise.totalReps += log.reps_completed;

      exercise.bestSetReps = Math.max(
        exercise.bestSetReps,
        log.reps_completed,
      );

      if (log.weight_kg !== null) {
        const weight = Number(log.weight_kg);

        if (Number.isFinite(weight) && weight >= 0) {
          exercise.maxWeightKg =
            exercise.maxWeightKg === null
              ? weight
              : Math.max(exercise.maxWeightKg, weight);
        }
      }

      exercisesInSession.add(name);
    }

    for (const name of exercisesInSession) {
      const exercise = performance.get(name);

      if (exercise) {
        exercise.sessionsPerformed += 1;
      }
    }
  }

  return [...performance.values()].sort((a, b) =>
    a.exerciseName.localeCompare(b.exerciseName),
  );
}
