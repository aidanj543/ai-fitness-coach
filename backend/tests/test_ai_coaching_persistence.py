from uuid import UUID

import pytest
from sqlalchemy import select

from app.models.workout_plan import WorkoutPlan
from test_ai_workout_history_integration import add_recorded_workout
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"


@pytest.mark.parametrize("with_history", [True, False], ids=["with-history", "without-history"])
def test_generation_persists_coaching(
    client_and_session, owner_with_profile, workout_provider, with_history
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    if with_history:
        add_recorded_workout(db, user_id)

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 201, response.text
    workout_provider.generate_workout.assert_called_once()
    result = response.json()
    coaching = result["coaching"]
    assert result["user_id"] == user_id
    assert result["is_ai_generated"] is True

    squat, glute_bridge = coaching["exercises"]
    assert (squat["exercise_name"], squat["exercise_order"]) == ("Bodyweight Squat", 1)
    assert (glute_bridge["exercise_name"], glute_bridge["exercise_order"]) == ("Glute Bridge", 2)
    if with_history:
        assert "recent completed workout history" in coaching["summary"]
        assert "baseline of 12 reps per set" in squat["explanation"]
    else:
        assert "generated from your fitness profile" in coaching["summary"]
        assert "No recent completed sets were found" in squat["explanation"]
    assert "No recent completed sets were found" in glute_bridge["explanation"]

    saved_id, saved_coaching = db.execute(
        select(WorkoutPlan.id, WorkoutPlan.coaching_explanation)
        .where(WorkoutPlan.user_id == UUID(user_id))
    ).one()
    assert saved_id == UUID(result["id"])
    assert saved_coaching == coaching
