import { apiRequest } from "./api";
import type {
  AIWorkoutGenerationResponse,
  WorkoutPlanResponse,
} from "../types/workout";

export function generateWorkout(
  token: string,
): Promise<AIWorkoutGenerationResponse> {
  return apiRequest<AIWorkoutGenerationResponse>(
    "/ai-workouts/generate",
    {
      method: "POST",
      token,
      timeoutMs: 180_000,
    },
  );
}

export function getWorkoutPlans(
  token: string,
): Promise<WorkoutPlanResponse[]> {
  return apiRequest<WorkoutPlanResponse[]>("/workout-plans", { token });
}

export function getWorkoutPlan(
  token: string,
  planId: string,
): Promise<WorkoutPlanResponse> {
  return apiRequest<WorkoutPlanResponse>(
    `/workout-plans/${encodeURIComponent(planId)}`,
    { token },
  );
}
