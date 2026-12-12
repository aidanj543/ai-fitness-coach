
import { apiRequest } from "./api";

import type {
  ExerciseLogCreate,
  ExerciseLogResponse,
} from "../types/exerciseLog";

export function createExerciseLog(
  token: string,
  sessionId: string,
  payload: ExerciseLogCreate,
): Promise<ExerciseLogResponse> {
  return apiRequest<ExerciseLogResponse>(
    `/workout-sessions/${encodeURIComponent(sessionId)}/exercise-logs`,
    {
      method: "POST",
      token,
      body: payload,
    },
  );
}

export function getExerciseLogs(
  token: string,
  sessionId: string,
): Promise<ExerciseLogResponse[]> {
  return apiRequest<ExerciseLogResponse[]>(
    `/workout-sessions/${encodeURIComponent(sessionId)}/exercise-logs`,
    { token },
  );
}
