from unittest.mock import Mock
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

from app.main import app
from app.models.planned_exercise import PlannedExercise
from app.models.workout_plan import WorkoutPlan
from app.routers.ai_workouts import get_workout_generator
from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from app.services.ai_provider import WorkoutProvider
from app.services.ollama_workout_provider import WorkoutGenerationError
from app.services.workout_generator import WorkoutGeneratorService

GENERATE_URL = "/ai-workouts/generate"


@pytest.fixture
def workout_provider(monkeypatch):
    provider = Mock(spec=WorkoutProvider)
    provider.generate_workout.return_value = GeneratedWorkout(
        workout_title="Generated full body",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Bodyweight Squat", number_of_sets=3,
                number_of_reps=10, exercise_order=1,
            ),
            GeneratedExercise(
                exercise_name="Glute Bridge", number_of_sets=2,
                number_of_reps=8, exercise_order=2,
            ),
        ],
    )
    generator = WorkoutGeneratorService(provider)
    monkeypatch.setitem(app.dependency_overrides, get_workout_generator, lambda: generator)
    return provider


@pytest.fixture
def owner_with_profile(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    response = client.post(
        "/fitness-profiles",
        headers=headers,
        json={
            "fitness_goal": "general_fitness",
            "experience_level": "beginner",
            "days_per_week": 3,
            "session_minutes": 30,
            "equipment_available": [],
        },
    )
    assert response.status_code == 201, response.text
    return workout_plan_owner


def workout_record_counts(session):
    return (
        session.scalar(select(func.count()).select_from(WorkoutPlan)),
        session.scalar(select(func.count()).select_from(PlannedExercise)),
    )


def test_generates_and_saves_ai_workout(client_and_session, owner_with_profile, workout_provider):
    client, session = client_and_session
    user_id, headers = owner_with_profile

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    result = response.json()
    assert result["user_id"] == user_id
    assert result["is_ai_generated"] is True
    plan_id = UUID(result["id"])
    session.expunge_all()
    plan = session.get(WorkoutPlan, plan_id)
    assert plan is not None
    assert plan.user_id == UUID(user_id)
    assert plan.is_ai_generated is True
    assert plan.workout_title == workout_provider.generate_workout.return_value.workout_title
    assert [(exercise.exercise_order, exercise.exercise_name) for exercise in plan.planned_exercises] == [
        (1, "Bodyweight Squat"),
        (2, "Glute Bridge"),
    ]


def test_generation_requires_jwt(workout_provider):
    with TestClient(app) as client:
        response = client.post(GENERATE_URL)

    assert response.status_code == 401
    workout_provider.generate_workout.assert_not_called()


def test_generation_requires_fitness_profile(client_and_session, workout_plan_owner, workout_provider):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 404
    workout_provider.generate_workout.assert_not_called()


def test_generation_failure_saves_nothing(client_and_session, owner_with_profile, workout_provider):
    client, session = client_and_session
    _, headers = owner_with_profile
    original_counts = workout_record_counts(session)
    workout_provider.generate_workout.side_effect = WorkoutGenerationError("Could not connect to Ollama.")

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 503
    assert workout_record_counts(session) == original_counts


def test_validation_failure_saves_nothing(client_and_session, owner_with_profile, workout_provider):
    client, session = client_and_session
    _, headers = owner_with_profile
    original_counts = workout_record_counts(session)
    workout = workout_provider.generate_workout.return_value
    workout.planned_exercises[1].exercise_name = "Dumbbell Curl"

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 422
    assert "Dumbbell Curl" in response.json()["detail"]
    assert workout_record_counts(session) == original_counts


def test_database_failure_rolls_back_plan_and_exercises(
    client_and_session, owner_with_profile, workout_provider, monkeypatch
):
    client, session = client_and_session
    _, headers = owner_with_profile
    original_plans, original_exercises = workout_record_counts(session)

    def fail_commit():
        session.flush()
        assert workout_record_counts(session) == (original_plans + 1, original_exercises + 2)
        raise SQLAlchemyError("Simulated commit failure")

    monkeypatch.setattr(session, "commit", fail_commit)

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 500
    assert workout_record_counts(session) == (original_plans, original_exercises)
