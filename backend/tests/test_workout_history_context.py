from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import Mock
from uuid import UUID, uuid4

import pytest
from sqlalchemy.orm import Session

from app.models.exercise_log import ExerciseLog
from app.models.workout_session import WorkoutSession
from app.services.workout_history_context import (
    WorkoutHistoryContextService,
)

BASE_TIME = datetime(2025, 1, 1, 12, tzinfo=timezone.utc)


@pytest.fixture
def history_owner(register_and_login):
    user_id, _ = register_and_login("historyowner@example.com")
    return UUID(user_id)


def add_session(db, user_id, *, started_at=BASE_TIME, ended_at=None, status="completed"):
    session = WorkoutSession(
        user_id=user_id,
        started_at=started_at,
        ended_at=(
            None if status == "in_progress" else ended_at or started_at + timedelta(hours=1)
        ),
        status=status,
    )
    db.add(session)
    db.flush()
    return session


def add_log(db, session, exercise_name, exercise_order, set_number, reps, weight):
    db.add(
        ExerciseLog(
            workout_session_id=session.id,
            exercise_name=exercise_name,
            exercise_order=exercise_order,
            set_number=set_number,
            reps_completed=reps,
            weight_kg=weight,
        )
    )
    db.flush()


def test_empty_workout_history(
    client_and_session,
    register_and_login,
):
    _, db = client_and_session
    user_id, _ = register_and_login(
        "emptyhistory@example.com"
    )

    service = WorkoutHistoryContextService(db)

    result = service.get_recent_history(
        UUID(user_id)
    )

    assert result.workouts == []


def test_history_returns_one_completed_workout(client_and_session, history_owner):
    _, db = client_and_session
    session = add_session(db, history_owner)

    workout, = WorkoutHistoryContextService(db).get_recent_history(history_owner).workouts

    assert workout.session_id == session.id
    assert workout.started_at == session.started_at
    assert workout.ended_at == session.ended_at


@pytest.mark.parametrize("total_completed", [5, 7], ids=["all-five", "limited-to-five"])
def test_history_returns_at_most_five_workouts(
    client_and_session, history_owner, total_completed
):
    _, db = client_and_session
    sessions = [
        add_session(db, history_owner, started_at=BASE_TIME + timedelta(days=day))
        for day in range(total_completed)
    ]

    history = WorkoutHistoryContextService(db).get_recent_history(history_owner)

    assert [workout.session_id for workout in history.workouts] == [
        session.id for session in reversed(sessions[-5:])
    ]


def test_history_orders_by_completion_time(client_and_session, history_owner):
    _, db = client_and_session
    latest = add_session(db, history_owner, ended_at=BASE_TIME + timedelta(hours=3))
    earliest = add_session(db, history_owner, ended_at=BASE_TIME + timedelta(hours=1))
    middle = add_session(
        db, history_owner,
        started_at=BASE_TIME + timedelta(hours=1),
        ended_at=BASE_TIME + timedelta(hours=2),
    )

    history = WorkoutHistoryContextService(db).get_recent_history(history_owner)

    assert [workout.session_id for workout in history.workouts] == [
        latest.id, middle.id, earliest.id
    ]


@pytest.mark.parametrize("status", ["in_progress", "abandoned"])
def test_history_excludes_uncompleted_workouts(client_and_session, history_owner, status):
    _, db = client_and_session
    completed = add_session(db, history_owner)
    excluded = add_session(db, history_owner, status=status)
    add_log(db, excluded, "Excluded exercise", 1, 1, 8, None)

    workout, = WorkoutHistoryContextService(db).get_recent_history(history_owner).workouts

    assert workout.session_id == completed.id
    assert workout.exercises == []


def test_history_keeps_each_users_sessions_and_logs_separate(
    client_and_session, history_owner, register_and_login
):
    _, db = client_and_session
    other_user, _ = register_and_login("otherhistoryowner@example.com")
    other_user_id = UUID(other_user)
    own_session = add_session(db, history_owner)
    other_session = add_session(db, other_user_id, started_at=BASE_TIME + timedelta(days=1))
    add_log(db, own_session, "Squat", 1, 1, 8, Decimal("75.25"))
    add_log(db, other_session, "Bench press", 1, 1, 5, Decimal("90.50"))
    service = WorkoutHistoryContextService(db)

    own_workout, = service.get_recent_history(history_owner).workouts
    other_workout, = service.get_recent_history(other_user_id).workouts

    assert own_workout.session_id == own_session.id
    assert other_workout.session_id == other_session.id
    assert [(log.exercise_name, log.reps_completed, log.weight_kg) for log in own_workout.exercises] == [
        ("Squat", 8, Decimal("75.25"))
    ]
    assert [(log.exercise_name, log.reps_completed, log.weight_kg) for log in other_workout.exercises] == [
        ("Bench press", 5, Decimal("90.50"))
    ]


def test_history_returns_completed_workout_with_no_logs(client_and_session, history_owner):
    _, db = client_and_session
    session = add_session(db, history_owner)

    workout, = WorkoutHistoryContextService(db).get_recent_history(history_owner).workouts

    assert workout.session_id == session.id
    assert workout.exercises == []


def test_history_returns_all_logs_in_exercise_and_set_order(client_and_session, history_owner):
    _, db = client_and_session
    session = add_session(db, history_owner)
    add_log(db, session, "Lunge", 2, 1, 10, Decimal("20.00"))
    add_log(db, session, "Squat", 1, 2, 6, Decimal("77.50"))
    add_log(db, session, "Squat", 1, 1, 8, Decimal("75.25"))

    workout, = WorkoutHistoryContextService(db).get_recent_history(history_owner).workouts

    assert [
        (log.exercise_order, log.set_number, log.exercise_name, log.reps_completed, log.weight_kg)
        for log in workout.exercises
    ] == [
        (1, 1, "Squat", 8, Decimal("75.25")),
        (1, 2, "Squat", 6, Decimal("77.50")),
        (2, 1, "Lunge", 10, Decimal("20.00")),
    ]


def test_history_preserves_null_weight_for_bodyweight_sets(client_and_session, history_owner):
    _, db = client_and_session
    session = add_session(db, history_owner)
    add_log(db, session, "Push-up", 1, 1, 12, None)

    workout, = WorkoutHistoryContextService(db).get_recent_history(history_owner).workouts
    log, = workout.exercises

    assert log.exercise_name == "Push-up"
    assert log.weight_kg is None


@pytest.mark.parametrize("limit", [0, 6])
def test_history_rejects_limits_outside_supported_range(limit):
    db = Mock(spec=Session)

    with pytest.raises(ValueError, match="History limit must be between 1 and 5"):
        WorkoutHistoryContextService(db).get_recent_history(uuid4(), limit=limit)

    db.scalars.assert_not_called()

