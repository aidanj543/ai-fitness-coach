import type { SessionWithLogs } from "./progressStats";

export interface ExerciseSessionPerformance {
  sessionId: string;
  completedAt: string;
  bestSetReps: number;
  maxWeightKg: number | null;
  totalSets: number;
  totalReps: number;
}

export interface ExerciseTrend {
  exerciseName: string;
  sessions: ExerciseSessionPerformance[];
  personalBestReps: number;
  personalBestWeightKg: number | null;
  latestRepsChange: number | null;
  latestWeightChangeKg: number | null;
}

export function calculateExerciseTrends(
  history: SessionWithLogs[],
): ExerciseTrend[] {
  const grouped = new Map<
    string,
    ExerciseSessionPerformance[]
  >();

  for (const { session, logs } of history) {
    if (
      session.status !== "completed" ||
      session.ended_at === null
    ) {
      continue;
    }

    const byExercise = new Map<
      string,
      ExerciseSessionPerformance
    >();

    for (const log of logs) {
      const name = log.exercise_name.trim();
      if (!name) continue;

      let entry = byExercise.get(name);

      if (!entry) {
        entry = {
          sessionId: session.id,
          completedAt: session.ended_at,
          bestSetReps: 0,
          maxWeightKg: null,
          totalSets: 0,
          totalReps: 0,
        };

        byExercise.set(name, entry);
      }

      entry.totalSets += 1;
      entry.totalReps += log.reps_completed;

        entry.bestSetReps = Math.max(
            entry.bestSetReps,
            log.reps_completed,
        );

        if (log.weight_kg !== null) {
        const weight = Number(log.weight_kg);

        if (Number.isFinite(weight) && weight >= 0) {
          entry.maxWeightKg =
            entry.maxWeightKg === null
              ? weight
              : Math.max(entry.maxWeightKg, weight);
        }
      }
    }

    for (const [name, entry] of byExercise) {
      const sessions = grouped.get(name) ?? [];
      sessions.push(entry);
      grouped.set(name, sessions);
    }
  }

  return [...grouped.entries()]
    .map(([exerciseName, entries]): ExerciseTrend => {
      const sessions = [...entries].sort(
        (a, b) =>
          Date.parse(a.completedAt) -
            Date.parse(b.completedAt) ||
          a.sessionId.localeCompare(b.sessionId),
      );

      const latest = sessions[sessions.length - 1];
      const previous = sessions[sessions.length - 2];

      const personalBestReps = Math.max(
        ...sessions.map((entry) => entry.bestSetReps),
      );

      const weights = sessions
        .map((entry) => entry.maxWeightKg)
        .filter((weight): weight is number =>
          weight !== null
        );

      const personalBestWeightKg =
        weights.length > 0 ? Math.max(...weights) : null;

      let latestWeightChangeKg: number | null = null;

      if (
        previous &&
        latest.maxWeightKg !== null &&
        previous.maxWeightKg !== null
      ) {
        latestWeightChangeKg =
          Math.round(
            (latest.maxWeightKg - previous.maxWeightKg) *
              100,
          ) / 100;
      }

      return {
        exerciseName,
        sessions,
        personalBestReps,
        personalBestWeightKg,
        latestRepsChange: previous
          ? latest.bestSetReps - previous.bestSetReps
          : null,
        latestWeightChangeKg,
      };
    })
    .sort((a, b) =>
      a.exerciseName.localeCompare(b.exerciseName),
    );
}
