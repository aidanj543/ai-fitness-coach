import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

FitnessGoal = Literal[
    "build_muscle",
    "lose_fat",
    "improve_endurance",
    "general_fitness"
]

ExperienceLevel = Literal[
    "beginner",
    "intermediate",
    "advanced"
]


class FitnessProfileCreate(BaseModel):

    fitness_goal: FitnessGoal

    experience_level: ExperienceLevel

    days_per_week: int = Field(ge=1, le=7)

    session_minutes: int = Field(ge=1, le=300)

    equipment_available: list[str] = Field(default_factory=list)


class FitnessProfileUpdate(BaseModel):
    fitness_goal: FitnessGoal | None = None

    experience_level: ExperienceLevel | None = None

    days_per_week: int | None = Field(default=None, ge=1, le=7)

    session_minutes: int | None = Field(default=None, ge=1, le=300)

    equipment_available: list[str] | None = None


class FitnessProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID

    user_id: uuid.UUID

    fitness_goal: FitnessGoal

    experience_level: ExperienceLevel

    days_per_week: int

    session_minutes: int

    equipment_available: list[str]

    updated_at: datetime


