from uuid import UUID

import pytest
from sqlalchemy import select

from app.models.planned_exercise import PlannedExercise


@pytest.fixture
def workout_plan_payload():
    return {
        "workout_title": "Leg day",
        "planned_exercises": [
            {
                "exercise_name": "Squat",
                "number_of_sets": 3,
                "number_of_reps": 8,
                "exercise_order": 1,
            },
            {
                "exercise_name": "Lunge",
                "number_of_sets": 2,
                "number_of_reps": 10,
                "exercise_order": 2,
            },
        ],
    }


@pytest.fixture
def workout_plan_owner(client_and_session):
    client, _ = client_and_session
    credentials = {
        "email": "workoutplanowner@example.com",
        "password": "ExamplePassword123!",
    }
    registration = client.post("/auth/register", json=credentials)
    assert registration.status_code == 201, registration.text

    login = client.post("/auth/login", json=credentials)
    assert login.status_code == 200, login.text

    return registration.json()["id"], {
        "Authorization": f"Bearer {login.json()['access_token']}",
    }


def test_create_workout_plan_persists_two_exercises(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, session = client_and_session
    user_id, headers = workout_plan_owner

    response = client.post("/workout-plans", json=workout_plan_payload, headers=headers)

    assert response.status_code == 201, response.text
    plan = response.json()
    assert plan["user_id"] == user_id
    assert len(plan["planned_exercises"]) == 2

    plan_id = UUID(plan["id"])
    exercises = session.scalars(
        select(PlannedExercise)
        .where(PlannedExercise.workout_plan_id == plan_id)
        .order_by(PlannedExercise.exercise_order)
    ).all()
    assert len(exercises) == 2
    assert {str(exercise.id) for exercise in exercises} == {
        exercise["id"] for exercise in plan["planned_exercises"]
    }
    assert [(exercise.exercise_order, exercise.exercise_name) for exercise in exercises] == [
        (1, "Squat"),
        (2, "Lunge"),
    ]


def test_create_workout_plan_returns_exercises_in_order(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    workout_plan_payload["planned_exercises"].reverse()

    response = client.post("/workout-plans", json=workout_plan_payload, headers=headers)

    assert response.status_code == 201, response.text
    exercises = response.json()["planned_exercises"]
    assert [(exercise["exercise_order"], exercise["exercise_name"]) for exercise in exercises] == [
        (1, "Squat"),
        (2, "Lunge"),
    ]


def test_create_workout_plan_without_jwt(client_and_session, workout_plan_payload):
    client, _ = client_and_session

    response = client.post("/workout-plans", json=workout_plan_payload)

    assert response.status_code == 401, response.text


@pytest.mark.parametrize(
    ("index", "field", "value", "location", "error_type"),
    [
        (0, "number_of_sets", 0, ["planned_exercises", 0, "number_of_sets"], "greater_than_equal"),
        (1, "exercise_order", 1, ["planned_exercises"], "value_error"),
    ],
    ids=["zero-sets", "duplicate-order"],
)
def test_create_workout_plan_rejects_invalid_exercises(
    client_and_session, workout_plan_owner, workout_plan_payload,
    index, field, value, location, error_type,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    workout_plan_payload["planned_exercises"][index][field] = value

    response = client.post("/workout-plans", json=workout_plan_payload, headers=headers)

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", *location]
    assert error["type"] == error_type


@pytest.mark.parametrize(
    ("field", "value", "error_type"),
    [
        ("planned_exercises", [], "too_short"),
        ("is_ai_generated", True, "extra_forbidden"),
    ],
)
def test_create_workout_plan_rejects_invalid_plan_fields(
    client_and_session, workout_plan_owner, workout_plan_payload, field, value, error_type
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    workout_plan_payload[field] = value

    response = client.post("/workout-plans", json=workout_plan_payload, headers=headers)

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", field]
    assert error["type"] == error_type


def test_create_workout_plan_rejects_another_users_id(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    other_user = client.post(
        "/auth/register",
        json={
            "email": "otherworkoutplanuser@example.com",
            "password": "ExamplePassword123!",
        },
    )
    assert other_user.status_code == 201, other_user.text
    workout_plan_payload["user_id"] = other_user.json()["id"]

    response = client.post("/workout-plans", json=workout_plan_payload, headers=headers)

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", "user_id"]
    assert error["type"] == "extra_forbidden"
