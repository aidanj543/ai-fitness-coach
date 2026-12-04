from uuid import UUID, uuid4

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
    return register_and_login(client, "workoutplanowner@example.com")


def register_and_login(client, email):
    credentials = {
        "email": email,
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


def create_plan(client, headers, payload):
    response = client.post("/workout-plans", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_list_workout_plans_when_empty(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get("/workout-plans", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == []


def test_list_two_workout_plans(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, _ = client_and_session
    user_id, headers = workout_plan_owner
    first = create_plan(client, headers, workout_plan_payload)
    second = create_plan(
        client, headers, {**workout_plan_payload, "workout_title": "Second leg day"}
    )

    response = client.get("/workout-plans", headers=headers)

    assert response.status_code == 200, response.text
    plans = response.json()
    assert len(plans) == 2
    assert {plan["id"] for plan in plans} == {first["id"], second["id"]}
    assert all(plan["user_id"] == user_id for plan in plans)


@pytest.mark.parametrize("endpoint", ["list", "detail"])
def test_get_workout_plan_includes_ordered_exercises(
    client_and_session, workout_plan_owner, workout_plan_payload, endpoint
):
    client, _ = client_and_session
    user_id, headers = workout_plan_owner
    expected_exercises = workout_plan_payload["planned_exercises"]
    unordered_payload = {**workout_plan_payload, "planned_exercises": expected_exercises[::-1]}
    created = create_plan(client, headers, unordered_payload)
    path = "/workout-plans" if endpoint == "list" else f"/workout-plans/{created['id']}"

    response = client.get(path, headers=headers)

    assert response.status_code == 200, response.text
    plan = response.json()
    if endpoint == "list":
        plan, = plan
    assert plan["id"] == created["id"]
    assert plan["user_id"] == user_id
    assert plan["workout_title"] == workout_plan_payload["workout_title"]
    exercises = plan["planned_exercises"]
    assert all(exercise["workout_plan_id"] == plan["id"] for exercise in exercises)
    assert [
        {field: exercise[field] for field in expected_exercises[0]}
        for exercise in exercises
    ] == expected_exercises


def test_workout_plan_get_endpoints_enforce_ownership(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, _ = client_and_session
    _, owner_headers = workout_plan_owner
    _, other_headers = register_and_login(client, "workoutplanreader@example.com")
    owner_plan = create_plan(client, owner_headers, workout_plan_payload)
    other_plan = create_plan(client, other_headers, workout_plan_payload)

    for headers, own_plan, foreign_plan in (
        (owner_headers, owner_plan, other_plan),
        (other_headers, other_plan, owner_plan),
    ):
        response = client.get("/workout-plans", headers=headers)
        assert response.status_code == 200, response.text
        assert [plan["id"] for plan in response.json()] == [own_plan["id"]]

        response = client.get(f"/workout-plans/{foreign_plan['id']}", headers=headers)
        assert response.status_code == 404, response.text


@pytest.mark.parametrize(
    ("plan_id", "expected_status"),
    [
        pytest.param(str(uuid4()), 404, id="nonexistent-uuid"),
        pytest.param("invalid-uuid", 422, id="invalid-uuid"),
    ],
)
def test_get_workout_plan_rejects_unknown_or_invalid_id(
    client_and_session, workout_plan_owner, plan_id, expected_status
):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get(f"/workout-plans/{plan_id}", headers=headers)

    assert response.status_code == expected_status, response.text


@pytest.mark.parametrize(
    "path",
    ["/workout-plans", f"/workout-plans/{uuid4()}"],
    ids=["list", "detail"],
)
def test_get_workout_plans_without_jwt(client_and_session, path):
    client, _ = client_and_session

    response = client.get(path)

    assert response.status_code == 401, response.text
