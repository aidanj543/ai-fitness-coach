
export interface ExerciseLogCreate {
  exercise_name: string;
  exercise_order: number;
  set_number: number;
  reps_completed: number;
  weight_kg: string | null;
}

export interface ExerciseLogResponse extends ExerciseLogCreate {
  id: string;
  workout_session_id: string;
}
