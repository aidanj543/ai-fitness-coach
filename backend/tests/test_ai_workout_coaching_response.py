from uuid import UUID

from sqlalchemy import select

from app.models.workout_plan import WorkoutPlan
from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from test_ai_workout_history_integration import add_recorded_workout
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"


def test_generation_returns_coaching_without_history(
    client_and_session, owner_with_profile, workout_provider
):
    client, _ = client_and_session
    _, headers = owner_with_profile

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    result = response.json()
    coaching = result["coaching"]
    assert "generated from your fitness profile" in coaching["summary"]
    assert [
        (entry["exercise_name"], entry["exercise_order"]) for entry in coaching["exercises"]
    ] == [
        (exercise["exercise_name"], exercise["exercise_order"])
        for exercise in result["planned_exercises"]
    ]
    assert coaching["exercises"]
    assert all(
        "No recent completed sets were found" in entry["explanation"]
        for entry in coaching["exercises"]
    )


def test_generation_returns_history_based_coaching_and_the_saved_plan(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    add_recorded_workout(db, user_id)

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    result = response.json()
    assert result["user_id"] == user_id
    assert result["is_ai_generated"] is True
    coaching = result["coaching"]
    assert "recent completed workout history" in coaching["summary"]
    squat, glute_bridge = coaching["exercises"]
    assert (squat["exercise_name"], squat["exercise_order"]) == ("Bodyweight Squat", 1)
    assert "3 recorded sets and a baseline of 12 reps per set" in squat["explanation"]
    assert "plans 3 sets of 10 reps" in squat["explanation"]
    assert (glute_bridge["exercise_name"], glute_bridge["exercise_order"]) == ("Glute Bridge", 2)
    assert "No recent completed sets were found" in glute_bridge["explanation"]

    plan, = db.scalars(select(WorkoutPlan).where(WorkoutPlan.user_id == UUID(user_id))).all()
    assert str(plan.id) == result["id"]
    assert plan.workout_title == result["workout_title"]
    assert plan.is_ai_generated is True
    assert {str(exercise.id) for exercise in plan.planned_exercises} == {
        exercise["id"] for exercise in result["planned_exercises"]
    }


def test_generation_returns_coaching_for_the_accepted_retry(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    add_recorded_workout(db, user_id)
    accepted = GeneratedWorkout(
        workout_title="Accepted workout",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Bodyweight Squat",
                exercise_order=1,
                number_of_sets=4,
                number_of_reps=14,
            )
        ],
    )
    rejected = accepted.model_copy(deep=True)
    rejected.planned_exercises[0].exercise_name = "Dumbbell Curl"
    workout_provider.generate_workout.side_effect = [rejected, accepted]

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    assert workout_provider.generate_workout.call_count == 2
    result = response.json()
    assert result["workout_title"] == "Accepted workout"
    exercise, = result["planned_exercises"]
    assert exercise["number_of_sets"] == 4
    explanation, = result["coaching"]["exercises"]
    assert "plans 4 sets of 14 reps" in explanation["explanation"]
    plan, = db.scalars(select(WorkoutPlan).where(WorkoutPlan.user_id == UUID(user_id))).all()
    assert str(plan.id) == result["id"]
