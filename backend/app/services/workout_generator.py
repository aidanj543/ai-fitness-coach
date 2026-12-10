from app.schemas.ai_workout import (
    GeneratedWorkout,
    WorkoutGenerationContext,
)

from app.services.ai_provider import WorkoutProvider


class WorkoutGeneratorService:
    def __init__(self, provider: WorkoutProvider):
        self.provider = provider

    def generate(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        result = self.provider.generate_workout(context)
        return GeneratedWorkout.model_validate(result)
