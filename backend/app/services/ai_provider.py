from typing import Protocol

from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext


class WorkoutProvider(Protocol):
    def generate_workout(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        ...
