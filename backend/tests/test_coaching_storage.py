from uuid import UUID

from sqlalchemy import select

from app.models.workout_plan import WorkoutPlan
from test_ai_workouts import owner_with_profile  # noqa: F401


def test_workout_plan_can_store_coaching(client_and_session, owner_with_profile):
    _, db = client_and_session
    user_id, _ = owner_with_profile
    coaching = {
        "summary": "Based on your recent workout history.",
        "exercises": [
            {
                "exercise_name": "Bodyweight Squat",
                "exercise_order": 1,
                "explanation": "Maintains your recent performance.",
            }
        ],
    }
    plan = WorkoutPlan(
        user_id=UUID(user_id),
        workout_title="Personalized Full Body",
        is_ai_generated=True,
        coaching_explanation=coaching,
    )
    db.add(plan)
    db.commit()

    saved_coaching = db.scalars(
        select(WorkoutPlan.coaching_explanation).where(WorkoutPlan.id == plan.id)
    ).one()
    assert saved_coaching == coaching
