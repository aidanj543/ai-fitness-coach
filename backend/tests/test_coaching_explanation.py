from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout, WorkoutGenerationContext
from app.services.coaching_explanation import CoachingExplanationService
from app.services.workout_history_context import (
    CompletedWorkoutHistoryEntry,
    ExerciseHistoryEntry,
    WorkoutHistoryContext,
)

BASE_TIME = datetime(2026, 12, 10, 18, tzinfo=timezone.utc)


def make_workout(sets=3, reps=10):
    return GeneratedWorkout(
        workout_title="Full Body Strength",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Bodyweight Squat",
                exercise_order=1,
                number_of_sets=sets,
                number_of_reps=reps,
            )
        ],
    )


def make_session(reps, *, exercise_name="Bodyweight Squat", started_at=BASE_TIME):
    return CompletedWorkoutHistoryEntry(
        session_id=uuid4(),
        started_at=started_at,
        ended_at=started_at + timedelta(minutes=30),
        exercises=[
            ExerciseHistoryEntry(
                exercise_name=exercise_name,
                exercise_order=1,
                set_number=set_number,
                reps_completed=reps_completed,
                weight_kg=None,
            )
            for set_number, reps_completed in enumerate(reps, start=1)
        ],
    )


def make_context(reps=None):
    context = WorkoutGenerationContext(
        fitness_goal="general_fitness",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=30,
    )
    if reps is not None:
        context.workout_history = WorkoutHistoryContext(workouts=[make_session(reps)])
    return context


def test_explains_workout_generated_without_history():
    result = CoachingExplanationService().explain(make_workout(), make_context())

    assert "generated from your fitness profile" in result.summary
    exercise, = result.exercises
    assert exercise.exercise_name == "Bodyweight Squat"
    assert exercise.exercise_order == 1
    assert "No recent completed sets were found" in exercise.explanation


def test_compares_planned_work_against_the_lower_median_of_recorded_reps():
    result = CoachingExplanationService().explain(
        make_workout(sets=5, reps=10),
        make_context([12, 8, 6, 10]),
    )

    assert "recent completed workout history" in result.summary
    exercise, = result.exercises
    assert "4 recorded sets and a baseline of 8 reps per set" in exercise.explanation
    assert "plans 5 sets of 10 reps" in exercise.explanation


def test_explains_when_history_contains_only_unrelated_exercises():
    context = make_context()
    context.workout_history.workouts.append(make_session([12, 12], exercise_name="Push-Up"))

    result = CoachingExplanationService().explain(make_workout(), context)

    assert "recent completed workout history" in result.summary
    exercise, = result.exercises
    assert "No recent completed sets were found" in exercise.explanation
    assert "using your fitness profile" in exercise.explanation


def test_explains_when_all_recorded_sets_have_zero_completed_reps():
    result = CoachingExplanationService().explain(make_workout(), make_context([0, 0, 0]))

    exercise, = result.exercises
    assert "contains no completed repetitions" in exercise.explanation
    assert "not enough performance information" in exercise.explanation


def test_uses_the_latest_matching_session_regardless_of_input_order():
    context = make_context([20, 20, 20])
    latest_match = make_session(
        [7, 9], exercise_name=" bodyweight SQUAT ", started_at=BASE_TIME + timedelta(days=1)
    )
    latest_unrelated = make_session(
        [15], exercise_name="Push-Up", started_at=BASE_TIME + timedelta(days=2)
    )
    context.workout_history.workouts.extend([latest_match, latest_unrelated])

    result = CoachingExplanationService().explain(make_workout(), context)

    exercise, = result.exercises
    assert "2 recorded sets and a baseline of 7 reps per set" in exercise.explanation
    assert context.workout_history.workouts[1] is latest_match


def test_returns_an_explanation_for_each_planned_exercise():
    workout = make_workout()
    workout.planned_exercises.append(
        GeneratedExercise(
            exercise_name="Push-Up",
            exercise_order=2,
            number_of_sets=2,
            number_of_reps=8,
        )
    )

    result = CoachingExplanationService().explain(workout, make_context([10, 10]))

    squat, push_up = result.exercises
    assert (squat.exercise_order, squat.exercise_name) == (1, "Bodyweight Squat")
    assert "baseline of 10 reps" in squat.explanation
    assert (push_up.exercise_order, push_up.exercise_name) == (2, "Push-Up")
    assert "No recent completed sets were found" in push_up.explanation
