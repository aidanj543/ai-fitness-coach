
import { apiRequest } from "./api";

import type {
  WorkoutSessionCreate,
  WorkoutSessionFinish,
  WorkoutSessionResponse,
} from "../types/workoutSession";

export function startWorkoutSession(
  token: string,
  payload: WorkoutSessionCreate,
): Promise<WorkoutSessionResponse> {
  return apiRequest<WorkoutSessionResponse>(
    "/workout-sessions",
    {
      method: "POST",
      token,
      body: payload,
    },
  );
}

export function getWorkoutSessions(
  token: string,
): Promise<WorkoutSessionResponse[]> {
  return apiRequest<WorkoutSessionResponse[]>(
    "/workout-sessions",
    { token },
  );
}

export function getWorkoutSession(
  token: string,
  sessionId: string,
): Promise<WorkoutSessionResponse> {
  return apiRequest<WorkoutSessionResponse>(
    `/workout-sessions/${encodeURIComponent(sessionId)}`,
    { token },
  );
}

export function finishWorkoutSession(
  token: string,
  sessionId: string,
  payload: WorkoutSessionFinish,
): Promise<WorkoutSessionResponse> {
  return apiRequest<WorkoutSessionResponse>(
    `/workout-sessions/${encodeURIComponent(sessionId)}/finish`,
    {
      method: "PATCH",
      token,
      body: payload,
    },
  );
}
