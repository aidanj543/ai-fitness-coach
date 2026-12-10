
export type FitnessGoal =
  | "build_muscle"
  | "lose_fat"
  | "improve_endurance"
  | "general_fitness";

export type ExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced";

export interface FitnessProfileCreate {
  fitness_goal: FitnessGoal;
  experience_level: ExperienceLevel;
  days_per_week: number;
  session_minutes: number;
  equipment_available: string[];
}

export interface FitnessProfileResponse
  extends FitnessProfileCreate {
  id: string;
  user_id: string;
  updated_at: string;
}

export type FitnessProfileUpdate =
  Partial<FitnessProfileCreate>;
