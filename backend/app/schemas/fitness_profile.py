from pydantic import BaseModel, Field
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
    pass

class FitnessProfileResponse(BaseModel):
    pass
