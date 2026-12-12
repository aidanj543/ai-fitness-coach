from datetime import timedelta
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.models.workout_plan import WorkoutPlan
from app.services.coaching_explanation import CoachingExplanationService
from app.services.progression_validator import ProgressionValidator
from app.services.workout_history_context import CompletedWorkoutHistoryEntry, ExerciseHistoryEntry
from test_ai_workouts import owner_with_profile, workout_provider  # noqa: F401
from test_progression_validator import make_context, make_workout

GENERATE_URL = "/ai-workouts/generate"


def test_coaching_failure_does_not_save_workout(
    client_and_session, owner_with_profile, workout_provider, monkeypatch
):
    client, db = client_and_session
    user_id, headers = owner_with_profile

    def fail_explanation(self, workout, context):
        raise RuntimeError("Simulated explanation failure")

    monkeypatch.setattr(CoachingExplanationService, "explain", fail_explanation)

    response = client.post(GENERATE_URL, headers=headers)

    assert response.status_code == 500, response.text
    assert response.json()["detail"] == "Could not prepare workout coaching"
    workout_provider.generate_workout.assert_called_once()
    saved = db.scalars(
        select(WorkoutPlan.id).where(WorkoutPlan.user_id == UUID(user_id))
    ).all()
    assert saved == []


def test_latest_zero_repetition_history_blocks_an_older_progression_baseline():
    context = make_context([12, 12, 10])
    older = context.workout_history.workouts[0]
    latest = CompletedWorkoutHistoryEntry(
        session_id=uuid4(),
        started_at=older.started_at + timedelta(days=1),
        ended_at=older.ended_at + timedelta(days=1),
        exercises=[
            ExerciseHistoryEntry(
                exercise_name="  GOBLET SQUAT  ",
                exercise_order=1,
                set_number=1,
                reps_completed=0,
                weight_kg=None,
            )
        ],
    )
    context.workout_history.workouts.append(latest)
    validator = ProgressionValidator()

    assert validator.get_progression_limits(context) == {}
    with pytest.raises(ValueError, match="Insufficient completed repetitions"):
        validator.validate(make_workout(1, 1), context)
