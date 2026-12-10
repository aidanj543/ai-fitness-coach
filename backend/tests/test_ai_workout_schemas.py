import pytest
from pydantic import ValidationError

from app.schemas.ai_workout import GeneratedWorkout


def workout_payload(orders):
    return {
        "workout_title": "Leg day",
        "planned_exercises": [
            {
                "exercise_name": "Squat",
                "number_of_sets": 3,
                "number_of_reps": 8,
                "exercise_order": order,
            }
            for order in orders
        ],
    }


@pytest.mark.parametrize(
    "orders",
    [
        pytest.param([1, 2], id="ordered"),
        pytest.param([3, 1, 2], id="unordered"),
        pytest.param(range(1, 13), id="maximum-exercises"),
    ],
)
def test_generated_workout_accepts_valid_payload(orders):
    payload = workout_payload(orders)

    workout = GeneratedWorkout.model_validate(payload)

    assert workout.model_dump() == payload


@pytest.mark.parametrize(
    ("field", "value", "error_type"),
    [
        pytest.param("workout_title", "", "string_too_short", id="empty-title"),
        pytest.param("planned_exercises", [], "too_short", id="empty-exercises"),
        pytest.param(
            "planned_exercises",
            workout_payload(range(1, 14))["planned_exercises"],
            "too_long",
            id="too-many-exercises",
        ),
        pytest.param("user_id", 123, "extra_forbidden", id="extra-user-id"),
        pytest.param(
            "is_ai_generated", True, "extra_forbidden", id="extra-is-ai-generated"
        ),
    ],
)
def test_generated_workout_rejects_invalid_fields(field, value, error_type):
    payload = workout_payload([1])
    payload[field] = value

    with pytest.raises(ValidationError) as exc_info:
        GeneratedWorkout.model_validate(payload)

    (error,) = exc_info.value.errors()
    assert error["loc"] == (field,)
    assert error["type"] == error_type


@pytest.mark.parametrize("field", ["number_of_sets", "number_of_reps"])
def test_generated_workout_rejects_zero_sets_or_reps(field):
    payload = workout_payload([1])
    payload["planned_exercises"][0][field] = 0

    with pytest.raises(ValidationError) as exc_info:
        GeneratedWorkout.model_validate(payload)

    (error,) = exc_info.value.errors()
    assert error["loc"] == ("planned_exercises", 0, field)
    assert error["type"] == "greater_than_equal"


@pytest.mark.parametrize(
    "orders",
    [
        pytest.param([1, 1], id="duplicate-order"),
        pytest.param([1, 3], id="gap-in-sequence"),
    ],
)
def test_generated_workout_rejects_invalid_order_sequence(orders):
    with pytest.raises(ValidationError, match="consecutive sequence starting at 1"):
        GeneratedWorkout.model_validate(workout_payload(orders))


def test_generated_workout_requires_exercise_order():
    payload = workout_payload([1])
    del payload["planned_exercises"][0]["exercise_order"]

    with pytest.raises(ValidationError) as exc_info:
        GeneratedWorkout.model_validate(payload)

    (error,) = exc_info.value.errors()
    assert error["loc"] == ("planned_exercises", 0, "exercise_order")
    assert error["type"] == "missing"
