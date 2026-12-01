from pydantic import BaseModel, Field
from typing import Literal


class FitnessProfileCreate(BaseModel):

    fitness_goal: str = Literal[
        "build_muscle",
        "lose_fat",
        "improve_endurance",
        "general_fitness"
    ]

    experience_level: str = Literal[
        "beginner",
        "intermediate",
        "advanced"
    ]

    days_per_week: int = Field(ge=1, le=7)

    session_minutes: int = Field(gt=0)

    equipment_available: list[str] = Field(default_factory=list)


class FitnessProfileUpdate(BaseModel):
    pass

class FitnessProfileResponse(BaseModel):
    pass
