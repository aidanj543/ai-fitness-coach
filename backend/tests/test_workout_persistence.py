from uuid import UUID, uuid4

import pytest
from psycopg.errors import ForeignKeyViolation, UniqueViolation
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.models.planned_exercise import PlannedExercise
from app.models.workout_plan import WorkoutPlan
from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from app.schemas.coaching_explanation import WorkoutCoachingExplanation
from app.services.workout_persistence import WorkoutPersistenceError, WorkoutPersistenceService


@pytest.fixture
def generated_workout():
    return GeneratedWorkout(
        workout_title="Generated leg day",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Lunge", number_of_sets=2, number_of_reps=10, exercise_order=2
            ),
            GeneratedExercise(
                exercise_name="Squat", number_of_sets=3, number_of_reps=8, exercise_order=1
            ),
        ],
    )


@pytest.fixture
def coaching():
    return WorkoutCoachingExplanation(
        summary="Based on your recent workout history.",
        exercises=[
            {
                "exercise_name": "Squat",
                "exercise_order": 1,
                "explanation": "Maintains your recent performance.",
            }
        ],
    )


def test_saves_generated_workout(
    client_and_session, workout_plan_owner, generated_workout, coaching
):
    _, session = client_and_session
    user_id = UUID(workout_plan_owner[0])

    plan = WorkoutPersistenceService().save_generated_workout(
        session, user_id, generated_workout, coaching=coaching
    )

    expected = sorted(generated_workout.planned_exercises, key=lambda exercise: exercise.exercise_order)
    assert [exercise.exercise_order for exercise in plan.planned_exercises] == [1, 2]
    plan_id = plan.id
    returned_exercise_ids = [exercise.id for exercise in plan.planned_exercises]

    session.expunge_all()
    persisted_plan = session.get(WorkoutPlan, plan_id)
    assert persisted_plan is not None
    assert persisted_plan.workout_title == generated_workout.workout_title
    assert persisted_plan.is_ai_generated is True
    assert persisted_plan.user_id == user_id
    assert persisted_plan.coaching_explanation == coaching.model_dump(mode="json")
    assert [exercise.id for exercise in persisted_plan.planned_exercises] == returned_exercise_ids
    assert [
        (exercise.exercise_name, exercise.number_of_sets, exercise.number_of_reps, exercise.exercise_order)
        for exercise in persisted_plan.planned_exercises
    ] == [
        (exercise.exercise_name, exercise.number_of_sets, exercise.number_of_reps, exercise.exercise_order)
        for exercise in expected
    ]


def test_rejects_nonexistent_owner(client_and_session, generated_workout, coaching):
    _, session = client_and_session
    missing_user_id = uuid4()

    with pytest.raises(WorkoutPersistenceError) as error:
        WorkoutPersistenceService().save_generated_workout(
            session, missing_user_id, generated_workout, coaching=coaching
        )

    assert isinstance(error.value.__cause__, IntegrityError)
    assert isinstance(error.value.__cause__.orig, ForeignKeyViolation)
    assert session.scalar(select(WorkoutPlan.id).where(WorkoutPlan.user_id == missing_user_id)) is None


def test_rolls_back_plan_and_exercises_after_exercise_insert_fails(
    client_and_session, workout_plan_owner, generated_workout, coaching
):
    _, session = client_and_session
    user_id = UUID(workout_plan_owner[0])
    exercise_count = select(func.count()).select_from(PlannedExercise)
    original_exercise_count = session.scalar(exercise_count)
    # Bypass schema validation so PostgreSQL rejects the duplicate exercise order.
    first, second = generated_workout.planned_exercises
    generated_workout.planned_exercises[1] = second.model_copy(
        update={"exercise_order": first.exercise_order}
    )

    with pytest.raises(WorkoutPersistenceError) as error:
        WorkoutPersistenceService().save_generated_workout(
            session, user_id, generated_workout, coaching=coaching
        )

    assert isinstance(error.value.__cause__, IntegrityError)
    assert isinstance(error.value.__cause__.orig, UniqueViolation)
    assert session.scalar(select(WorkoutPlan.id).where(WorkoutPlan.user_id == user_id)) is None
    assert session.scalar(exercise_count) == original_exercise_count
