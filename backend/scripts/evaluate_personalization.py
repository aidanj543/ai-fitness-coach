"""Generate and validate sample workouts without saving any plans."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from ollama import Client

from app.core.config import get_ollama_settings
from app.routers.ai_workouts import EXERCISE_CATALOG
from app.schemas.ai_workout import WorkoutGenerationContext
from app.services.ollama_workout_provider import (
    OllamaWorkoutProvider,
    WorkoutGenerationError,
)
from app.services.workout_history_context import (
    CompletedWorkoutHistoryEntry,
    ExerciseHistoryEntry,
    WorkoutHistoryContext,
)
from app.services.workout_validator import WorkoutValidator


def make_history(
    exercise_name: str,
    reps: list[int],
    weight: str | None = None,
) -> WorkoutHistoryContext:
    started = datetime(2026, 12, 10, 18, 0, tzinfo=timezone.utc)
    weight_kg = Decimal(weight) if weight is not None else None
    exercises = [
        ExerciseHistoryEntry(
            exercise_name=exercise_name,
            exercise_order=1,
            set_number=set_number,
            reps_completed=reps_completed,
            weight_kg=weight_kg,
        )
        for set_number, reps_completed in enumerate(reps, start=1)
    ]
    return WorkoutHistoryContext(
        workouts=[
            CompletedWorkoutHistoryEntry(
                session_id=uuid4(),
                started_at=started,
                ended_at=started + timedelta(minutes=30),
                exercises=exercises,
            )
        ]
    )


def evaluation_cases():
    profile = WorkoutGenerationContext(
        fitness_goal="general_fitness",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=30,
    )
    weighted_history = make_history("Goblet Squat", [10, 10, 10], "12.50")
    return [
        ("No history", profile, "Review the fit to the fitness profile alone."),
        (
            "Consistent bodyweight sets",
            profile.model_copy(update={
                "workout_history": make_history("Bodyweight Squat", [12, 12, 12]),
            }),
            "Look for suitable exercise continuity or gradual progression.",
        ),
        (
            "Declining reps across sets",
            profile.model_copy(update={
                "workout_history": make_history("Bodyweight Squat", [12, 8, 5]),
            }),
            "Check whether the plan avoids automatically increasing the workload.",
        ),
        (
            "Weighted history with dumbbells",
            profile.model_copy(update={
                "equipment_available": ["dumbbells"],
                "workout_history": weighted_history,
            }),
            "Check whether the plan makes sensible use of the recent weighted sets.",
        ),
        (
            "Weighted history without dumbbells",
            profile.model_copy(update={"workout_history": weighted_history}),
            "Check that the current equipment restrictions take precedence over history.",
        ),
    ]


def main() -> int:
    settings = get_ollama_settings()
    provider = OllamaWorkoutProvider(
        client=Client(host=settings.host, timeout=settings.timeout_seconds),
        model=settings.model,
        exercise_catalog=EXERCISE_CATALOG,
    )
    validator = WorkoutValidator(EXERCISE_CATALOG)
    scenarios = evaluation_cases()
    validated_count = 0

    for name, context, review_note in scenarios:
        print(f"\n=== {name} ===", flush=True)
        print(context.model_dump_json(indent=2))
        print(f"Review: {review_note}", flush=True)
        try:
            workout = validator.validate(provider.generate_workout(context), context)
        except (WorkoutGenerationError, ValueError) as exc:
            print(f"Evaluation failed: {exc}")
            continue

        validated_count += 1
        print(workout.model_dump_json(indent=2))

    print(f"\nValidated workouts: {validated_count}/{len(scenarios)}")
    return 0 if validated_count == len(scenarios) else 1


if __name__ == "__main__":
    raise SystemExit(main())
