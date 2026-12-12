import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.coaching_explanation import WorkoutCoachingExplanation


class PlannedExerciseCreate(BaseModel):
    exercise_name: str = Field(min_length=1, max_length=255)
    number_of_sets: int = Field(ge=1, le=32_767)
    number_of_reps: int = Field(ge=1, le=32_767)
    exercise_order: int = Field(ge=1, le=32_767)


class WorkoutPlanCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    workout_title: str = Field(min_length=1, max_length=255)
    planned_exercises: list[PlannedExerciseCreate] = Field(min_length=1)

    @field_validator("planned_exercises")
    @classmethod
    def validate_unique_exercise_orders(
        cls, planned_exercises: list[PlannedExerciseCreate]
    ) -> list[PlannedExerciseCreate]:
        orders = {exercise.exercise_order for exercise in planned_exercises}
        if len(orders) != len(planned_exercises):
            raise ValueError("Exercise order values must be unique")
        return planned_exercises


class PlannedExerciseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workout_plan_id: uuid.UUID
    exercise_name: str
    number_of_sets: int
    number_of_reps: int
    exercise_order: int


class WorkoutPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    workout_title: str
    is_ai_generated: bool
    created_at: datetime
    planned_exercises: list[PlannedExerciseResponse]
    coaching_explanation: WorkoutCoachingExplanation | None = None
