from pydantic import BaseModel, Field


class ExerciseCoachingExplanation(BaseModel):
    exercise_name: str
    exercise_order: int
    explanation: str


class WorkoutCoachingExplanation(BaseModel):
    summary: str
    exercises: list[ExerciseCoachingExplanation] = Field(default_factory=list)
