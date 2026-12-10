
from time import perf_counter

from ollama import Client

from app.schemas.ai_workout import WorkoutGenerationContext
from app.services.ollama_workout_provider import (
    OllamaWorkoutProvider,
)
from app.services.workout_generator import WorkoutGeneratorService


def main():
    context = WorkoutGenerationContext(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=45,
        equipment_available=["dumbbells"],
    )

    client = Client(
        host="http://localhost:11434",
        timeout=300.0,
    )

    provider = OllamaWorkoutProvider(
        client=client,
        model="qwen3:4b",
    )

    service = WorkoutGeneratorService(provider)

    start_time = perf_counter()
    workout = service.generate(context)
    elapsed_time = perf_counter() - start_time
    print(workout.model_dump_json(indent=2))
    print(f"Elapsed time: {elapsed_time:.2f} seconds")


if __name__ == "__main__":
    main()
