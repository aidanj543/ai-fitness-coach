from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest

from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout, WorkoutGenerationContext
from app.services.progression_validator import ProgressionValidator
from app.services.workout_history_context import (
    CompletedWorkoutHistoryEntry,
    ExerciseHistoryEntry,
    WorkoutHistoryContext,
)


def make_context(reps: list[int] | None = None) -> WorkoutGenerationContext:
    context = WorkoutGenerationContext(
        fitness_goal="general_fitness",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=30,
        equipment_available=["dumbbells"],
    )
    if reps is not None:
        started_at = datetime(2026, 12, 10, 18, tzinfo=timezone.utc)
        context.workout_history = WorkoutHistoryContext(
            workouts=[
                CompletedWorkoutHistoryEntry(
                    session_id=uuid4(),
                    started_at=started_at,
                    ended_at=started_at + timedelta(minutes=30),
                    exercises=[
                        ExerciseHistoryEntry(
                            exercise_name="Goblet Squat",
                            exercise_order=1,
                            set_number=set_number,
                            reps_completed=reps_completed,
                            weight_kg=None,
                        )
                        for set_number, reps_completed in enumerate(reps, start=1)
                    ],
                )
            ]
        )
    return context


def make_workout(sets: int, reps: int) -> GeneratedWorkout:
    return GeneratedWorkout(
        workout_title="Test workout",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Goblet Squat",
                number_of_sets=sets,
                number_of_reps=reps,
                exercise_order=1,
            )
        ],
    )


def test_accepts_reasonable_progression():
    context = make_context([12, 12, 10])
    workout = make_workout(4, 14)

    assert ProgressionValidator().validate(workout, context) is workout


def test_rejects_excessive_sets():
    context = make_context([12, 12, 10])
    workout = make_workout(6, 12)

    with pytest.raises(ValueError, match="Excessive set progression"):
        ProgressionValidator().validate(workout, context)


def test_rejects_excessive_reps():
    context = make_context([12, 12, 10])
    workout = make_workout(3, 20)

    with pytest.raises(ValueError, match="Excessive rep progression"):
        ProgressionValidator().validate(workout, context)


def test_accepts_no_history():
    context = make_context()
    workout = make_workout(3, 10)

    assert ProgressionValidator().validate(workout, context) is workout


@pytest.mark.parametrize("allowance", ["max_additional_sets", "max_additional_reps"])
def test_rejects_negative_allowances(allowance):
    with pytest.raises(ValueError, match="allowances must be nonnegative"):
        ProgressionValidator(**{allowance: -1})
