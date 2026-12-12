from datetime import datetime
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.models.workout_session import WorkoutSession


@pytest.fixture
def create_workout_plan(client_and_session):
    client, _ = client_and_session

    def create(headers):
        response = client.post(
            "/workout-plans",
            json={
                "workout_title": "Leg day",
                "planned_exercises": [
                    {
                        "exercise_name": "Squat",
                        "number_of_sets": 3,
                        "number_of_reps": 8,
                        "exercise_order": 1,
                    }
                ],
            },
            headers=headers,
        )
        assert response.status_code == 201, response.text
        return response.json()["id"]

    return create


@pytest.mark.parametrize("with_plan", [False, True], ids=["without-plan", "owned-plan"])
def test_start_workout_session(
    client_and_session, workout_plan_owner, create_workout_plan, with_plan
):
    client, session = client_and_session
    user_id, headers = workout_plan_owner
    plan_id = create_workout_plan(headers) if with_plan else None
    payload = {"workout_plan_id": plan_id} if with_plan else {}

    response = client.post("/workout-sessions", json=payload, headers=headers)

    assert response.status_code == 201, response.text
    result = response.json()
    assert result["status"] == "in_progress"
    assert result["ended_at"] is None
    assert result["user_id"] == user_id
    assert result["workout_plan_id"] == plan_id
    assert result["started_at"] is not None

    table = WorkoutSession.__table__
    saved = session.execute(
        select(table).where(table.c.id == UUID(result["id"]))
    ).one()
    assert saved.status == "in_progress"
    assert saved.ended_at is None
    assert saved.user_id == UUID(user_id)
    assert saved.workout_plan_id == (UUID(plan_id) if plan_id is not None else None)
    assert saved.started_at == datetime.fromisoformat(result["started_at"])


def test_start_workout_session_with_nonexistent_plan(
    client_and_session, workout_plan_owner
):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.post(
        "/workout-sessions", json={"workout_plan_id": str(uuid4())}, headers=headers
    )

    assert response.status_code == 404, response.text


def test_start_workout_session_with_another_users_plan(
    client_and_session, workout_plan_owner, register_and_login, create_workout_plan
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    plan_id = create_workout_plan(other_headers)

    response = client.post(
        "/workout-sessions", json={"workout_plan_id": plan_id}, headers=headers
    )

    assert response.status_code == 404, response.text


def test_start_workout_session_without_authentication(client_and_session):
    client, _ = client_and_session

    response = client.post("/workout-sessions", json={})

    assert response.status_code == 401, response.text


def test_start_workout_session_with_invalid_uuid(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.post(
        "/workout-sessions", json={"workout_plan_id": "not-a-uuid"}, headers=headers
    )

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", "workout_plan_id"]
