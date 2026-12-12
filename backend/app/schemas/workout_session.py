import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class WorkoutSessionCreate(BaseModel):
    workout_plan_id: uuid.UUID | None = None


class WorkoutSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    workout_plan_id: uuid.UUID | None
    started_at: datetime
    ended_at: datetime | None
    status: Literal["in_progress", "completed", "abandoned"]


class WorkoutSessionFinish(BaseModel):
    status: Literal["completed", "abandoned"]
