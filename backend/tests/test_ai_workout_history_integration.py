from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select

from app.models.exercise_log import ExerciseLog
from app.models.planned_exercise import PlannedExercise
from app.models.workout_plan import WorkoutPlan
from app.models.workout_session import WorkoutSession
from app.services.workout_history_context import WorkoutHistoryContextService
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"
STARTED_AT = datetime(2026, 12, 10, 18, tzinfo=timezone.utc)


def add_recorded_workout(
    db, user_id, *, started_at=STARTED_AT, status="completed",
    exercise_name="Bodyweight Squat", reps_completed=12,
):
    workout_session = WorkoutSession(
        user_id=UUID(user_id),
        started_at=started_at,
        ended_at=started_at + timedelta(minutes=45),
        status=status,
    )
    db.add(workout_session)
    db.flush()
    for set_number in range(1, 4):
        db.add(
            ExerciseLog(
                workout_session_id=workout_session.id,
                exercise_name=exercise_name,
                exercise_order=1,
                set_number=set_number,
                reps_completed=reps_completed,
                weight_kg=None,
            )
        )
    db.flush()
    return workout_session


def test_retrieves_recorded_workout_for_generation(client_and_session, workout_plan_owner):
    _, db = client_and_session
    user_id, _ = workout_plan_owner
    workout_session = add_recorded_workout(db, user_id)

    history = WorkoutHistoryContextService(db).get_recent_history(UUID(user_id))

    recorded_workout, = history.workouts
    assert recorded_workout.session_id == workout_session.id
    assert len(recorded_workout.exercises) == 3
    exercise = recorded_workout.exercises[0]
    assert exercise.exercise_name == "Bodyweight Squat"
    assert exercise.reps_completed == 12
    assert exercise.weight_kg is None


def test_generation_passes_empty_history_when_user_has_no_workouts(
    client_and_session, owner_with_profile, workout_provider
):
    client, _ = client_and_session
    _, headers = owner_with_profile

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    context = workout_provider.generate_workout.call_args.args[0]
    assert context.workout_history.workouts == []


def test_generation_receives_completed_workout_and_persists_valid_plan(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    completed = add_recorded_workout(db, user_id)

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    context = workout_provider.generate_workout.call_args.args[0]
    recorded, = context.workout_history.workouts
    assert recorded.session_id == completed.id
    assert recorded.started_at == completed.started_at
    assert recorded.ended_at == completed.ended_at
    assert len(recorded.exercises) == 3
    exercise = recorded.exercises[0]
    assert exercise.exercise_name == "Bodyweight Squat"
    assert exercise.reps_completed == 12
    assert exercise.weight_kg is None

    plan_id = UUID(response.json()["id"])
    plan = db.get(WorkoutPlan, plan_id, populate_existing=True)
    expected = workout_provider.generate_workout.return_value
    assert plan is not None
    assert plan.user_id == UUID(user_id)
    assert plan.is_ai_generated is True
    assert plan.workout_title == expected.workout_title
    exercises = db.scalars(
        select(PlannedExercise)
        .where(PlannedExercise.workout_plan_id == plan_id)
        .order_by(PlannedExercise.exercise_order)
    ).all()
    assert [
        (item.exercise_order, item.exercise_name, item.number_of_sets, item.number_of_reps)
        for item in exercises
    ] == [
        (item.exercise_order, item.exercise_name, item.number_of_sets, item.number_of_reps)
        for item in expected.planned_exercises
    ]


def test_generation_receives_only_the_five_most_recent_completed_workouts(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    sessions = [
        add_recorded_workout(db, user_id, started_at=STARTED_AT + timedelta(days=day))
        for day in range(7)
    ]

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    context = workout_provider.generate_workout.call_args.args[0]
    assert [workout.session_id for workout in context.workout_history.workouts] == [
        session.id for session in reversed(sessions[-5:])
    ]


def test_generation_excludes_abandoned_and_other_users_workouts(
    client_and_session, owner_with_profile, workout_provider, register_and_login
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    other_user_id, _ = register_and_login("other-ai-history@example.com")
    completed = add_recorded_workout(db, user_id)
    add_recorded_workout(
        db, user_id, status="abandoned", exercise_name="Abandoned session exercise"
    )
    add_recorded_workout(db, other_user_id, exercise_name="Other user exercise")

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    context = workout_provider.generate_workout.call_args.args[0]
    recorded, = context.workout_history.workouts
    assert recorded.session_id == completed.id
    assert len(recorded.exercises) == 3
    assert all(
        exercise.exercise_name == "Bodyweight Squat"
        for exercise in recorded.exercises
    )


def test_generation_with_history_still_rejects_unavailable_equipment(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    completed = add_recorded_workout(db, user_id)
    workout_provider.generate_workout.return_value.planned_exercises[0].exercise_name = (
        "Dumbbell Curl"
    )

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 422, response.text
    assert response.json()["detail"] == "Required equipment unavailable for: Dumbbell Curl"
    assert workout_provider.generate_workout.call_count == 2
    context = workout_provider.generate_workout.call_args.args[0]
    assert [workout.session_id for workout in context.workout_history.workouts] == [completed.id]
    assert db.scalars(select(WorkoutPlan.id).where(WorkoutPlan.user_id == UUID(user_id))).all() == []


def test_generation_caps_excessive_progression_before_saving(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    add_recorded_workout(db, user_id)
    original = workout_provider.generate_workout.return_value.planned_exercises[0]
    original.number_of_sets = 6
    original.number_of_reps = 20

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    result = response.json()
    adjusted = result["planned_exercises"][0]
    assert (adjusted["number_of_sets"], adjusted["number_of_reps"]) == (4, 14)
    assert (original.number_of_sets, original.number_of_reps) == (6, 20)
    assert "plans 4 sets of 14 reps" in result["coaching"]["exercises"][0]["explanation"]
    plan, = db.scalars(
        select(WorkoutPlan).where(WorkoutPlan.user_id == UUID(user_id))
    ).all()
    assert plan.id == UUID(result["id"])
    saved = db.get(PlannedExercise, UUID(adjusted["id"]), populate_existing=True)
    assert saved is not None
    assert (saved.number_of_sets, saved.number_of_reps) == (4, 14)
