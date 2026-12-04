from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.workout_plan import WorkoutPlanCreate


@pytest.fixture
def workout_plan_payload():
    return {
        "workout_title": "Leg day",
        "planned_exercises": [
            {
                "exercise_name": "Squat",
                "number_of_sets": 3,
                "number_of_reps": 8,
                "exercise_order": 1,
            },
            {
                "exercise_name": "Lunge",
                "number_of_sets": 2,
                "number_of_reps": 10,
                "exercise_order": 2,
            },
        ],
    }


def test_workout_plan_create_accepts_two_exercises(workout_plan_payload):
    plan = WorkoutPlanCreate.model_validate(workout_plan_payload)

    assert plan.model_dump() == workout_plan_payload


@pytest.mark.parametrize(
    ("field", "value", "error_type"),
    [
        pytest.param("workout_title", "", "string_too_short", id="empty-title"),
        pytest.param("workout_title", "x" * 256, "string_too_long", id="long-title"),
        pytest.param("planned_exercises", [], "too_short", id="empty-exercise-list"),
    ],
)
def test_workout_plan_create_rejects_invalid_fields(
    workout_plan_payload, field, value, error_type
):
    workout_plan_payload[field] = value

    with pytest.raises(ValidationError) as exc_info:
        WorkoutPlanCreate.model_validate(workout_plan_payload)

    error, = exc_info.value.errors()
    assert error["loc"] == (field,)
    assert error["type"] == error_type


@pytest.mark.parametrize(
    ("field", "value"),
    [("number_of_sets", 0), ("number_of_reps", -1), ("exercise_order", 0)],
)
def test_workout_plan_create_rejects_invalid_exercise_fields(
    workout_plan_payload, field, value
):
    workout_plan_payload["planned_exercises"][0][field] = value

    with pytest.raises(ValidationError) as exc_info:
        WorkoutPlanCreate.model_validate(workout_plan_payload)

    error, = exc_info.value.errors()
    assert error["loc"] == ("planned_exercises", 0, field)
    assert error["type"] == "greater_than_equal"


def test_workout_plan_create_rejects_duplicate_exercise_orders(workout_plan_payload):
    first_exercise, second_exercise = workout_plan_payload["planned_exercises"]
    second_exercise["exercise_order"] = first_exercise["exercise_order"]

    with pytest.raises(ValidationError) as exc_info:
        WorkoutPlanCreate.model_validate(workout_plan_payload)

    error, = exc_info.value.errors()
    assert error["loc"] == ("planned_exercises",)
    assert error["type"] == "value_error"
    assert "Exercise order values must be unique" in error["msg"]


def test_workout_plan_create_rejects_unexpected_user_id(workout_plan_payload):
    workout_plan_payload["user_id"] = str(uuid4())

    with pytest.raises(ValidationError) as exc_info:
        WorkoutPlanCreate.model_validate(workout_plan_payload)

    error, = exc_info.value.errors()
    assert error["loc"] == ("user_id",)
    assert error["type"] == "extra_forbidden"
