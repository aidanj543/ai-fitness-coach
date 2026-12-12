import type { WorkoutSessionResponse } from "../types/workoutSession";

import type {
  ExerciseLogResponse,
} from "../types/exerciseLog";

export interface ProgressStats {
  completedWorkouts: number;
  totalTrainingMinutes: number;
  totalSetsLogged: number;
  totalWeightVolumeKg: number;
}

export interface SessionWithLogs {
  session: WorkoutSessionResponse;
  logs: ExerciseLogResponse[];
}

export function calculateProgressStats(
  sessions: SessionWithLogs[],
): ProgressStats {
  let completedWorkouts = 0;
  let totalTrainingMs = 0;
  let totalSetsLogged = 0;
  let totalVolumeCentikilograms = 0;

  for (const { session, logs } of sessions) {
    if (session.status !== "completed") continue;

    completedWorkouts += 1;
    if (session.ended_at !== null) {
      totalTrainingMs += Date.parse(session.ended_at) - Date.parse(session.started_at);
    }

    totalSetsLogged += logs.length;
    for (const log of logs) {
      const weightCentikilograms = Math.round(Number(log.weight_kg ?? 0) * 100);
      totalVolumeCentikilograms += log.reps_completed * weightCentikilograms;
    }
  }

  return {
    completedWorkouts,
    totalTrainingMinutes: Math.floor(totalTrainingMs / 60_000),
    totalSetsLogged,
    totalWeightVolumeKg: totalVolumeCentikilograms / 100,
  };
}
