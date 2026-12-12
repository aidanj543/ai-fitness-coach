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



def test_rejects_progression_based_on_unusually_high_set():
    context = make_context([12, 8, 5])

    # Old validator accepted 14 reps because max = 12.
    # New validator uses median = 8.
    workout = make_workout(3, 14)

    with pytest.raises(
        ValueError,
        match="Excessive rep progression",
    ):
        ProgressionValidator().validate(workout, context)


def test_accepts_progression_from_median_repetitions():
    context = make_context([12, 8, 5])
    workout = make_workout(3, 10)

    assert ProgressionValidator().validate(
        workout, context
    ) is workout


def test_rejects_zero_repetition_history():
    context = make_context([0, 0, 0])
    workout = make_workout(3, 10)

    with pytest.raises(
        ValueError,
        match="Insufficient completed repetitions",
    ):
        ProgressionValidator().validate(workout, context)


def test_handles_partial_zero_repetition_history():
    context = make_context([10, 0, 8])
    workout = make_workout(3, 12)

    # Sorted reps: [0, 8, 10].
    # Median = 8, so maximum permitted = 10.
    with pytest.raises(
        ValueError,
        match="maximum 10 reps",
    ):
        ProgressionValidator().validate(workout, context)


def test_limits_do_not_fall_back_when_latest_session_has_zero_reps():
    context = make_context([12, 12, 10])
    latest = make_context([0, 0, 0]).workout_history.workouts[0]
    latest.started_at += timedelta(days=1)
    latest.ended_at += timedelta(days=1)
    context.workout_history.workouts.append(latest)

    assert ProgressionValidator().get_progression_limits(context) == {}


def test_matches_exercise_names_case_insensitively():
    context = make_context([10, 10, 10])
    workout = make_workout(3, 20)

    workout.planned_exercises[0].exercise_name = (
        "  GOBLET SQUAT  "
    )

    with pytest.raises(
        ValueError,
        match="Excessive rep progression",
    ):
        ProgressionValidator().validate(workout, context)


def test_validation_does_not_modify_workout():
    context = make_context([12, 12, 10])
    workout = make_workout(3, 12)

    original = workout.model_dump()

    ProgressionValidator().validate(workout, context)

    assert workout.model_dump() == original



def test_uses_most_recent_matching_session():
    context = make_context([15, 15, 15])

    old_session = context.workout_history.workouts[0]

    newer_session = CompletedWorkoutHistoryEntry(
        session_id=uuid4(),
        started_at=old_session.started_at
        + timedelta(days=3),
        ended_at=old_session.ended_at
        + timedelta(days=3),
        exercises=[
            ExerciseHistoryEntry(
                exercise_name="Goblet Squat",
                exercise_order=1,
                set_number=index,
                reps_completed=8,
                weight_kg=None,
            )
            for index in range(1, 4)
        ],
    )

    # Deliberately supply oldest first.
    context.workout_history.workouts = [
        old_session,
        newer_session,
    ]

    workout = make_workout(3, 14)

    # The newer workout recorded 8 reps.
    # Therefore, the allowed maximum is 10.
    with pytest.raises(
        ValueError,
        match="maximum 10 reps",
    ):
        ProgressionValidator().validate(workout, context)
