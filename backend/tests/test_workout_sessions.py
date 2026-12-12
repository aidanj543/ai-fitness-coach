from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.models.exercise_log import ExerciseLog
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


@pytest.fixture
def start_workout_session(client_and_session):
    client, _ = client_and_session

    def start(headers):
        response = client.post("/workout-sessions", json={}, headers=headers)
        assert response.status_code == 201, response.text
        return response.json()

    return start


def test_list_own_workout_sessions(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    first = start_workout_session(headers)
    second = start_workout_session(headers)

    response = client.get("/workout-sessions", headers=headers)

    assert response.status_code == 200, response.text
    sessions = response.json()
    assert len(sessions) == 2
    assert {item["id"]: item for item in sessions} == {
        first["id"]: first,
        second["id"]: second,
    }


def test_list_workout_sessions_when_empty(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get("/workout-sessions", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == []


def test_list_workout_sessions_excludes_another_users_sessions(
    client_and_session, workout_plan_owner, register_and_login, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    owned = start_workout_session(headers)
    start_workout_session(other_headers)

    response = client.get("/workout-sessions", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == [owned]


def test_list_workout_sessions_sorts_newest_first(
    client_and_session, workout_plan_owner
):
    client, db = client_and_session
    user_id, headers = workout_plan_owner
    oldest = WorkoutSession(
        id=UUID(int=1),
        user_id=UUID(user_id),
        started_at=datetime(2025, 1, 1, tzinfo=timezone.utc),
    )
    newest = WorkoutSession(
        id=UUID(int=2),
        user_id=UUID(user_id),
        started_at=datetime(2025, 1, 2, tzinfo=timezone.utc),
    )
    db.add_all([oldest, newest])
    db.commit()

    response = client.get("/workout-sessions", headers=headers)

    assert response.status_code == 200, response.text
    assert [item["id"] for item in response.json()] == [str(newest.id), str(oldest.id)]


def test_get_owned_workout_session(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    owned = start_workout_session(headers)

    response = client.get(f"/workout-sessions/{owned['id']}", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == owned


def test_get_nonexistent_workout_session(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get(f"/workout-sessions/{uuid4()}", headers=headers)

    assert response.status_code == 404, response.text


def test_get_another_users_workout_session(
    client_and_session, workout_plan_owner, register_and_login, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    other = start_workout_session(other_headers)

    response = client.get(f"/workout-sessions/{other['id']}", headers=headers)

    assert response.status_code == 404, response.text


@pytest.mark.parametrize(
    "path", ["/workout-sessions", f"/workout-sessions/{UUID(int=1)}"], ids=["list", "detail"]
)
def test_read_workout_sessions_without_jwt(client_and_session, path):
    client, _ = client_and_session

    response = client.get(path)

    assert response.status_code == 401, response.text


def test_get_workout_session_with_malformed_uuid(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get("/workout-sessions/not-a-uuid", headers=headers)

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["path", "session_id"]


@pytest.mark.parametrize("finish_status", ["completed", "abandoned"])
def test_finish_active_workout_session(
    client_and_session, workout_plan_owner, start_workout_session, finish_status
):
    client, db = client_and_session
    _, headers = workout_plan_owner
    active = start_workout_session(headers)

    response = client.patch(
        f"/workout-sessions/{active['id']}/finish",
        json={"status": finish_status},
        headers=headers,
    )

    assert response.status_code == 200, response.text
    finished = response.json()
    assert finished["status"] == finish_status
    assert finished["started_at"] == active["started_at"]
    assert finished["ended_at"] is not None
    started_at = datetime.fromisoformat(active["started_at"])
    ended_at = datetime.fromisoformat(finished["ended_at"])
    assert ended_at >= started_at

    saved = db.get(WorkoutSession, UUID(active["id"]), populate_existing=True)
    assert saved is not None
    assert saved.status == finish_status
    assert saved.started_at == started_at
    assert saved.ended_at == ended_at


def test_finish_nonexistent_workout_session(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.patch(
        f"/workout-sessions/{uuid4()}/finish",
        json={"status": "completed"},
        headers=headers,
    )

    assert response.status_code == 404, response.text


def test_finish_another_users_workout_session(
    client_and_session, workout_plan_owner, register_and_login, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    other = start_workout_session(other_headers)

    response = client.patch(
        f"/workout-sessions/{other['id']}/finish",
        json={"status": "completed"},
        headers=headers,
    )

    assert response.status_code == 404, response.text


@pytest.mark.parametrize(
    ("original_status", "requested_status"),
    [("completed", "abandoned"), ("abandoned", "completed")],
    ids=["already-completed", "already-abandoned"],
)
def test_finish_already_finished_workout_session(
    client_and_session, workout_plan_owner, original_status, requested_status
):
    client, db = client_and_session
    user_id, headers = workout_plan_owner
    session_id = uuid4()
    ended_at = datetime(2025, 1, 1, 12, 30, tzinfo=timezone.utc)
    db.add(
        WorkoutSession(
            id=session_id,
            user_id=UUID(user_id),
            started_at=datetime(2025, 1, 1, 12, tzinfo=timezone.utc),
            ended_at=ended_at,
            status=original_status,
        )
    )
    db.commit()

    response = client.patch(
        f"/workout-sessions/{session_id}/finish",
        json={"status": requested_status},
        headers=headers,
    )

    assert response.status_code == 409, response.text
    saved = db.get(WorkoutSession, session_id, populate_existing=True)
    assert saved is not None
    assert saved.status == original_status
    assert saved.ended_at == ended_at


def test_finish_workout_session_rejects_in_progress(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    active = start_workout_session(headers)

    response = client.patch(
        f"/workout-sessions/{active['id']}/finish",
        json={"status": "in_progress"},
        headers=headers,
    )

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", "status"]


def test_finish_workout_session_without_authentication(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    active = start_workout_session(headers)

    response = client.patch(
        f"/workout-sessions/{active['id']}/finish", json={"status": "completed"}
    )

    assert response.status_code == 401, response.text


@pytest.fixture
def exercise_log_payload():
    return {
        "exercise_name": "Squat",
        "exercise_order": 1,
        "set_number": 1,
        "reps_completed": 8,
        "weight_kg": "75.25",
    }


def assert_saved_exercise_log(db, log_id, session_id, payload):
    saved = db.get(ExerciseLog, UUID(log_id), populate_existing=True)
    assert saved is not None
    assert saved.workout_session_id == UUID(session_id)
    assert saved.exercise_name == payload["exercise_name"]
    assert saved.exercise_order == payload["exercise_order"]
    assert saved.set_number == payload["set_number"]
    assert saved.reps_completed == payload["reps_completed"]
    weight = payload["weight_kg"]
    assert saved.weight_kg == (Decimal(weight) if weight is not None else None)


@pytest.fixture
def log_exercise_set(client_and_session):
    client, db = client_and_session

    def log(session_id, headers, payload):
        response = client.post(
            f"/workout-sessions/{session_id}/exercise-logs", json=payload, headers=headers
        )
        assert response.status_code == 201, response.text
        result = response.json()
        assert result == {"id": result["id"], "workout_session_id": session_id, **payload}
        assert_saved_exercise_log(db, result["id"], session_id, payload)
        return result["id"]

    return log


@pytest.mark.parametrize(
    ("exercise_name", "weight"),
    [("Squat", "75.25"), ("Push-up", None)],
    ids=["weighted", "bodyweight"],
)
def test_log_exercise_set(
    workout_plan_owner, start_workout_session, exercise_log_payload, log_exercise_set,
    exercise_name, weight,
):
    _, headers = workout_plan_owner
    active = start_workout_session(headers)
    payload = {**exercise_log_payload, "exercise_name": exercise_name, "weight_kg": weight}

    log_exercise_set(active["id"], headers, payload)


def test_log_multiple_distinct_sets(
    workout_plan_owner, start_workout_session, exercise_log_payload, log_exercise_set
):
    _, headers = workout_plan_owner
    active = start_workout_session(headers)
    payloads = [
        exercise_log_payload,
        {**exercise_log_payload, "set_number": 2},
        {**exercise_log_payload, "exercise_name": "Lunge", "exercise_order": 2},
    ]

    log_ids = [log_exercise_set(active["id"], headers, payload) for payload in payloads]

    assert len(set(log_ids)) == len(payloads)


def test_log_duplicate_exercise_set_preserves_first_record(
    client_and_session, workout_plan_owner, start_workout_session,
    exercise_log_payload, log_exercise_set,
):
    client, db = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    first_id = log_exercise_set(session_id, headers, exercise_log_payload)

    response = client.post(
        f"/workout-sessions/{session_id}/exercise-logs",
        json={**exercise_log_payload, "reps_completed": 5, "weight_kg": "80.50"},
        headers=headers,
    )

    assert response.status_code == 409, response.text
    assert_saved_exercise_log(db, first_id, session_id, exercise_log_payload)
    saved_ids = db.scalars(
        select(ExerciseLog.id).where(ExerciseLog.workout_session_id == UUID(session_id))
    ).all()
    assert saved_ids == [UUID(first_id)]


@pytest.mark.parametrize("finish_status", ["completed", "abandoned"])
def test_log_exercise_set_in_finished_session(
    client_and_session, workout_plan_owner, start_workout_session, exercise_log_payload,
    finish_status,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    finished = client.patch(
        f"/workout-sessions/{session_id}/finish", json={"status": finish_status}, headers=headers
    )
    assert finished.status_code == 200, finished.text

    response = client.post(
        f"/workout-sessions/{session_id}/exercise-logs", json=exercise_log_payload, headers=headers
    )

    assert response.status_code == 409, response.text


def test_log_exercise_set_in_nonexistent_session(
    client_and_session, workout_plan_owner, exercise_log_payload
):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.post(
        f"/workout-sessions/{uuid4()}/exercise-logs", json=exercise_log_payload, headers=headers
    )

    assert response.status_code == 404, response.text


def test_log_exercise_set_in_another_users_session(
    client_and_session, workout_plan_owner, register_and_login, start_workout_session,
    exercise_log_payload,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    other = start_workout_session(other_headers)

    response = client.post(
        f"/workout-sessions/{other['id']}/exercise-logs",
        json=exercise_log_payload,
        headers=headers,
    )

    assert response.status_code == 404, response.text


def test_log_exercise_set_without_authentication(
    client_and_session, workout_plan_owner, start_workout_session, exercise_log_payload
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]

    response = client.post(
        f"/workout-sessions/{session_id}/exercise-logs", json=exercise_log_payload
    )

    assert response.status_code == 401, response.text


def test_log_exercise_set_with_invalid_data(
    client_and_session, workout_plan_owner, start_workout_session, exercise_log_payload
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]

    response = client.post(
        f"/workout-sessions/{session_id}/exercise-logs",
        json={**exercise_log_payload, "reps_completed": -1},
        headers=headers,
    )

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["body", "reps_completed"]


def test_list_exercise_logs_with_one_set(
    client_and_session, workout_plan_owner, start_workout_session,
    exercise_log_payload, log_exercise_set,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    log_id = log_exercise_set(session_id, headers, exercise_log_payload)

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == [
        {"id": log_id, "workout_session_id": session_id, **exercise_log_payload}
    ]


def test_list_exercise_logs_with_multiple_sets(
    client_and_session, workout_plan_owner, start_workout_session,
    exercise_log_payload, log_exercise_set,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    second_session_id = start_workout_session(headers)["id"]
    log_exercise_set(second_session_id, headers, exercise_log_payload)
    expected = []
    for set_number in (1, 2):
        payload = {**exercise_log_payload, "set_number": set_number}
        log_id = log_exercise_set(session_id, headers, payload)
        expected.append({"id": log_id, "workout_session_id": session_id, **payload})

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 200, response.text
    logs = response.json()
    assert len(logs) == len(expected)
    assert {log["id"]: log for log in logs} == {log["id"]: log for log in expected}


def test_list_exercise_logs_orders_by_exercise_then_set(
    client_and_session, workout_plan_owner, start_workout_session,
    exercise_log_payload, log_exercise_set,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    for exercise_order, set_number in [(2, 2), (1, 2), (2, 1), (1, 1)]:
        payload = {
            **exercise_log_payload,
            "exercise_order": exercise_order,
            "set_number": set_number,
        }
        log_exercise_set(session_id, headers, payload)

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 200, response.text
    assert [(log["exercise_order"], log["set_number"]) for log in response.json()] == [
        (1, 1), (1, 2), (2, 1), (2, 2)
    ]


def test_list_exercise_logs_when_empty(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == []


@pytest.mark.parametrize("finish_status", ["completed", "abandoned"])
def test_list_exercise_logs_in_finished_session(
    client_and_session, workout_plan_owner, start_workout_session,
    exercise_log_payload, log_exercise_set, finish_status,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]
    log_id = log_exercise_set(session_id, headers, exercise_log_payload)
    finished = client.patch(
        f"/workout-sessions/{session_id}/finish", json={"status": finish_status}, headers=headers
    )
    assert finished.status_code == 200, finished.text

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 200, response.text
    assert response.json() == [
        {"id": log_id, "workout_session_id": session_id, **exercise_log_payload}
    ]


def test_list_exercise_logs_in_another_users_session(
    client_and_session, workout_plan_owner, register_and_login, start_workout_session,
    exercise_log_payload, log_exercise_set,
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    _, other_headers = register_and_login("otherworkoutsessionuser@example.com")
    session_id = start_workout_session(other_headers)["id"]
    log_exercise_set(session_id, other_headers, exercise_log_payload)

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs", headers=headers)

    assert response.status_code == 404, response.text


def test_list_exercise_logs_in_nonexistent_session(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get(f"/workout-sessions/{uuid4()}/exercise-logs", headers=headers)

    assert response.status_code == 404, response.text


def test_list_exercise_logs_without_authentication(
    client_and_session, workout_plan_owner, start_workout_session
):
    client, _ = client_and_session
    _, headers = workout_plan_owner
    session_id = start_workout_session(headers)["id"]

    response = client.get(f"/workout-sessions/{session_id}/exercise-logs")

    assert response.status_code == 401, response.text


def test_list_exercise_logs_with_invalid_session_uuid(client_and_session, workout_plan_owner):
    client, _ = client_and_session
    _, headers = workout_plan_owner

    response = client.get("/workout-sessions/not-a-uuid/exercise-logs", headers=headers)

    assert response.status_code == 422, response.text
    error, = response.json()["detail"]
    assert error["loc"] == ["path", "session_id"]
