import { apiRequest } from "./api";
import type { WorkoutPlanResponse } from "../types/workout";

export function generateWorkout(
  token: string,
): Promise<WorkoutPlanResponse> {
  return apiRequest<WorkoutPlanResponse>("/ai-workouts/generate", {
    method: "POST",
    token,
  });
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
