
import uuid
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ExerciseLogCreate(BaseModel):
    exercise_name: str = Field(
        min_length=1,
        max_length=255,
    )
    exercise_order: int = Field(ge=1, le=32_767)
    set_number: int = Field(ge=1, le=32_767)
    reps_completed: int = Field(ge=0, le=32_767)
    weight_kg: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=6,
        decimal_places=2,
    )


class ExerciseLogResponse(ExerciseLogCreate):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workout_session_id: uuid.UUID
