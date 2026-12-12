from pydantic import BaseModel, Field, ConfigDict, model_validator

from app.services.workout_history_context import WorkoutHistoryContext

from .fitness_profile import ExperienceLevel, FitnessGoal


class GeneratedExercise(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exercise_name: str = Field(min_length=1, max_length=255)

    number_of_sets: int = Field(ge=1, le=32_767)

    number_of_reps: int = Field(ge=1, le=32_767)

    exercise_order: int = Field(ge=1, le=32_767)


class GeneratedWorkout(BaseModel):
    model_config = ConfigDict(extra="forbid")

    workout_title: str = Field(min_length=1, max_length=255)

    planned_exercises: list[GeneratedExercise] = Field(min_length=1, max_length=12)

    @model_validator(mode="after")
    def validate_exercise_sequence(self) -> "GeneratedWorkout":
        orders = sorted(exercise.exercise_order for exercise in self.planned_exercises)
        if orders != list(range(1, len(orders) + 1)):
            raise ValueError("Exercise orders must form a consecutive sequence starting at 1")
        return self


class WorkoutGenerationContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fitness_goal: FitnessGoal

    experience_level: ExperienceLevel

    days_per_week: int = Field(ge=1, le=7)

    session_minutes: int = Field(ge=1, le=300)

    equipment_available: list[str] = Field(default_factory=list)

    workout_history: WorkoutHistoryContext = Field(default_factory=WorkoutHistoryContext)
