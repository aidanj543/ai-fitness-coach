
export interface PlannedExerciseCreate {
  exercise_name: string;
  number_of_sets: number;
  number_of_reps: number;
  exercise_order: number;
}

export interface WorkoutPlanCreate {
  workout_title: string;
  planned_exercises: PlannedExerciseCreate[];
}

export interface PlannedExerciseResponse
  extends PlannedExerciseCreate {
  id: string;
  workout_plan_id: string;
}

export interface WorkoutPlanResponse {
  id: string;
  user_id: string;
  workout_title: string;
  is_ai_generated: boolean;
  created_at: string;
  planned_exercises: PlannedExerciseResponse[];
  coaching_explanation: WorkoutCoachingExplanation | null;
}

export interface ExerciseCoachingExplanation {
  exercise_name: string;
  exercise_order: number;
  explanation: string;
}

export interface WorkoutCoachingExplanation {
  summary: string;
  exercises: ExerciseCoachingExplanation[];
}

export interface AIWorkoutGenerationResponse extends WorkoutPlanResponse {
  coaching: WorkoutCoachingExplanation;
}
