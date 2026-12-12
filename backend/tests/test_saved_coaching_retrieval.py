import pytest

from test_ai_workout_history_integration import add_recorded_workout
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401
from test_workout_plans import workout_plan_payload  # noqa: F401

GENERATE_URL = "/ai-workouts/generate"


@pytest.mark.parametrize("endpoint", ["detail", "list"])
def test_saved_ai_workout_returns_coaching(
    client_and_session, owner_with_profile, workout_provider, endpoint
):
    client, db = client_and_session
    user_id, headers = owner_with_profile
    add_recorded_workout(db, user_id)
    generated = client.post(GENERATE_URL, headers=headers)
    assert generated.status_code == 201, generated.text
    result = generated.json()
    plan_id = result["id"]
    path = f"/workout-plans/{plan_id}" if endpoint == "detail" else "/workout-plans"

    db.expunge_all()
    response = client.get(path, headers=headers)

    assert response.status_code == 200, response.text
    if endpoint == "detail":
        plan = response.json()
    else:
        plan, = (item for item in response.json() if item["id"] == plan_id)

    assert plan["id"] == plan_id
    assert plan["user_id"] == user_id
    assert plan["is_ai_generated"] is True
    assert plan["planned_exercises"] == result["planned_exercises"]
    assert "recent completed workout history" in result["coaching"]["summary"]
    assert plan["coaching_explanation"] == result["coaching"]
    workout_provider.generate_workout.assert_called_once()


def test_saved_manual_workout_returns_null_coaching(
    client_and_session, workout_plan_owner, workout_plan_payload
):
    client, db = client_and_session
    _, headers = workout_plan_owner
    created = client.post("/workout-plans", json=workout_plan_payload, headers=headers)
    assert created.status_code == 201, created.text
    plan_id = created.json()["id"]

    db.expunge_all()
    detail = client.get(f"/workout-plans/{plan_id}", headers=headers)
    listing = client.get("/workout-plans", headers=headers)

    assert detail.status_code == 200, detail.text
    assert detail.json()["coaching_explanation"] is None
    assert listing.status_code == 200, listing.text
    plan, = (item for item in listing.json() if item["id"] == plan_id)
    assert plan["coaching_explanation"] is None
