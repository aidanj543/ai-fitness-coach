from uuid import UUID

import pytest
from sqlalchemy import select

from app.models.workout_plan import WorkoutPlan
from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from app.services.ollama_workout_provider import WorkoutGenerationError
from test_ai_workout_history_integration import add_recorded_workout
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"


def make_workout(exercise_name: str, *, sets: int = 3) -> GeneratedWorkout:
    return GeneratedWorkout(
        workout_title="Generated Workout",
        planned_exercises=[
            GeneratedExercise(
                exercise_name=exercise_name,
                number_of_sets=sets,
                number_of_reps=10,
                exercise_order=1,
            )
        ],
    )


def saved_plans(db, user_id):
    return db.scalars(select(WorkoutPlan).where(WorkoutPlan.user_id == UUID(user_id))).all()


def test_valid_first_attempt_does_not_retry(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    workout_provider.generate_workout.return_value = make_workout("Bodyweight Squat")

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    plan, = saved_plans(db, user_id)
    assert str(plan.id) == response.json()["id"]
    assert plan.is_ai_generated is True


@pytest.mark.parametrize("rejection", ["catalog", "progression"])
def test_second_attempt_saves_only_the_valid_workout(
    client_and_session, owner_with_profile, workout_provider, rejection
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    if rejection == "progression":
        add_recorded_workout(db, user_id, reps_completed=0)
        rejected = make_workout("Bodyweight Squat")
    else:
        rejected = make_workout("Unknown exercise")
    accepted = make_workout("Glute Bridge")
    observed_plan_counts = []

    def generate(_context):
        observed_plan_counts.append(len(saved_plans(db, user_id)))
        return next(attempts)

    attempts = iter([rejected, accepted])
    workout_provider.generate_workout.side_effect = generate

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    assert workout_provider.generate_workout.call_count == 2
    assert observed_plan_counts == [0, 0]
    plan, = saved_plans(db, user_id)
    assert str(plan.id) == response.json()["id"]
    exercise, = plan.planned_exercises
    assert exercise.exercise_name == "Glute Bridge"


def test_two_rejected_attempts_return_last_validation_error_and_save_nothing(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    workout_provider.generate_workout.side_effect = [
        make_workout("Unknown exercise"),
        make_workout("Dumbbell Curl"),
    ]

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 422, response.text
    assert response.json()["detail"] == "Required equipment unavailable for: Dumbbell Curl"
    assert workout_provider.generate_workout.call_count == 2
    assert saved_plans(db, user_id) == []


def test_provider_failure_does_not_retry(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    workout_provider.generate_workout.side_effect = WorkoutGenerationError("Ollama unavailable")

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 503, response.text
    workout_provider.generate_workout.assert_called_once()
    assert saved_plans(db, user_id) == []


def test_schema_validation_failure_does_not_retry(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    workout_provider.generate_workout.return_value = {"workout_title": "Missing exercises"}

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 422, response.text
    assert response.json()["detail"] == "Invalid generated workout"
    workout_provider.generate_workout.assert_called_once()
    assert saved_plans(db, user_id) == []
