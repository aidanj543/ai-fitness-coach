
from statistics import median
from time import perf_counter

from ollama import Client

from app.schemas.ai_workout import WorkoutGenerationContext
from app.services.ollama_workout_provider import (
    OllamaWorkoutProvider,
)
from app.services.workout_generator import WorkoutGeneratorService


def main():
    scenarios = {
        "A": WorkoutGenerationContext(
            fitness_goal="general_fitness",
            experience_level="beginner",
            days_per_week=3,
            session_minutes=30,
        ),
        "B": WorkoutGenerationContext(
            fitness_goal="build_muscle",
            experience_level="beginner",
            days_per_week=3,
            session_minutes=45,
            equipment_available=["dumbbells"],
        ),
        "C": WorkoutGenerationContext(
            fitness_goal="improve_endurance",
            experience_level="intermediate",
            days_per_week=3,
            session_minutes=40,
            equipment_available=["resistance bands"],
        ),
        "D": WorkoutGenerationContext(
            fitness_goal="build_muscle",
            experience_level="advanced",
            days_per_week=3,
            session_minutes=60,
            equipment_available=["dumbbells", "bench"],
        ),
    }

    client = Client(
        host="http://localhost:11434",
        timeout=300.0,
    )

    provider = OllamaWorkoutProvider(
        client=client,
        model="qwen3:4b",
    )

    service = WorkoutGeneratorService(provider)

    results = []
    runs_per_scenario = 3
    for scenario, context in scenarios.items():
        for run in range(1, runs_per_scenario + 1):
            print(f"Scenario {scenario}, run {run}/{runs_per_scenario}", flush=True)
            workout = None
            error = None
            start_time = perf_counter()
            try:
                workout = service.generate(context)
            except Exception as exc:
                error = f"{type(exc).__name__}: {exc}"
            elapsed_time = perf_counter() - start_time

            results.append({
                "scenario": scenario,
                "attempt": run,
                "success": workout is not None,
                "elapsed_seconds": elapsed_time,
                "exercise_count": len(workout.planned_exercises) if workout is not None else 0,
                "error": error,
            })

            if workout is not None:
                print(workout.model_dump_json(indent=2))
            else:
                print(f"Generation failed: {error}")
            print(f"Elapsed time: {elapsed_time:.2f} seconds")

    total_attempts = len(results)
    successful_latencies = [
        result["elapsed_seconds"] for result in results if result["success"]
    ]
    successful_generations = len(successful_latencies)
    schema_success_rate = successful_generations / total_attempts

    print("\nBenchmark summary")
    print(f"Total attempts: {total_attempts}")
    print(f"Successful generations: {successful_generations}")
    print(f"Schema success rate: {schema_success_rate:.2%}")
    if successful_latencies:
        print(f"Median generation latency: {median(successful_latencies):.2f} seconds")
        print(f"Slowest generation latency: {max(successful_latencies):.2f} seconds")
    else:
        print("Median generation latency: N/A")
        print("Slowest generation latency: N/A")

    return results


if __name__ == "__main__":
    main()
