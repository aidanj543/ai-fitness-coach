from uuid import UUID

from sqlalchemy import select

from app.models.planned_exercise import PlannedExercise
from app.models.workout_plan import WorkoutPlan
from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from test_ai_workout_history_integration import add_recorded_workout
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"


def make_generated_workout(sets: int, reps: int) -> GeneratedWorkout:
    return GeneratedWorkout(
        workout_title="Personalized Strength",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Bodyweight Squat",
                exercise_order=1,
                number_of_sets=sets,
                number_of_reps=reps,
            )
        ],
    )


def test_adjustment_persistence_and_coaching_agree(
    client_and_session, owner_with_profile, workout_provider
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    recorded = add_recorded_workout(db, user_id)
    original = make_generated_workout(sets=6, reps=20)
    workout_provider.generate_workout.return_value = original

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    context = workout_provider.generate_workout.call_args.args[0]
    history_entry, = context.workout_history.workouts
    assert history_entry.session_id == recorded.id
    assert [entry.reps_completed for entry in history_entry.exercises] == [12, 12, 12]
    assert original == make_generated_workout(sets=6, reps=20)

    result = response.json()
    exercise, = result["planned_exercises"]
    assert (exercise["number_of_sets"], exercise["number_of_reps"]) == (4, 14)
    explanation, = result["coaching"]["exercises"]
    assert explanation["exercise_name"] == exercise["exercise_name"] == "Bodyweight Squat"
    assert explanation["exercise_order"] == exercise["exercise_order"] == 1
    assert "3 recorded sets and a baseline of 12 reps per set" in explanation["explanation"]
    assert "plans 4 sets of 14 reps" in explanation["explanation"]

    user_uuid = UUID(user_id)
    db.expunge_all()
    plan = db.scalars(select(WorkoutPlan).where(WorkoutPlan.user_id == user_uuid)).one()
    assert plan.id == UUID(result["id"])
    assert plan.workout_title == result["workout_title"] == "Personalized Strength"
    assert plan.is_ai_generated is True
    saved_exercise = db.scalars(
        select(PlannedExercise).where(PlannedExercise.workout_plan_id == plan.id)
    ).one()
    assert saved_exercise.id == UUID(exercise["id"])
    assert saved_exercise.exercise_name == exercise["exercise_name"]
    assert saved_exercise.exercise_order == exercise["exercise_order"]
    assert (saved_exercise.number_of_sets, saved_exercise.number_of_reps) == (4, 14)
