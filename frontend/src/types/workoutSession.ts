
export type WorkoutSessionStatus =
  | "in_progress"
  | "completed"
  | "abandoned";

export interface WorkoutSessionCreate {
  workout_plan_id?: string | null;
}

export interface WorkoutSessionFinish {
  status: "completed" | "abandoned";
}

export interface WorkoutSessionResponse {
  id: string;
  user_id: string;
  workout_plan_id: string | null;
  started_at: string;
  ended_at: string | null;
  status: WorkoutSessionStatus;
}
