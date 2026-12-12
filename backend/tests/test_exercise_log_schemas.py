from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas.exercise_log import ExerciseLogCreate


@pytest.fixture
def exercise_log_payload():
    return {
        "exercise_name": "Squat",
        "exercise_order": 1,
        "set_number": 1,
        "reps_completed": 8,
        "weight_kg": "75.25",
    }


def test_accepts_weighted_exercise(exercise_log_payload):
    log = ExerciseLogCreate.model_validate(exercise_log_payload)

    assert log.weight_kg == Decimal("75.25")


def test_accepts_bodyweight_exercise_with_null_weight(exercise_log_payload):
    exercise_log_payload.update(exercise_name="Push-up", weight_kg=None)

    log = ExerciseLogCreate.model_validate(exercise_log_payload)

    assert log.weight_kg is None


def test_accepts_zero_completed_reps(exercise_log_payload):
    exercise_log_payload["reps_completed"] = 0

    log = ExerciseLogCreate.model_validate(exercise_log_payload)

    assert log.reps_completed == 0


def test_accepts_smallint_maximum(exercise_log_payload):
    exercise_log_payload.update(exercise_order=32_767, set_number=32_767, reps_completed=32_767)

    log = ExerciseLogCreate.model_validate(exercise_log_payload)

    assert (log.exercise_order, log.set_number, log.reps_completed) == (32_767, 32_767, 32_767)


@pytest.mark.parametrize(
    ("field", "value", "error_type"),
    [
        pytest.param("reps_completed", -1, "greater_than_equal", id="negative-reps"),
        pytest.param("set_number", 0, "greater_than_equal", id="zero-set-number"),
        pytest.param("exercise_order", 0, "greater_than_equal", id="zero-exercise-order"),
        pytest.param("weight_kg", "-0.01", "greater_than_equal", id="negative-weight"),
        pytest.param("exercise_name", "", "string_too_short", id="empty-name"),
        pytest.param("weight_kg", "75.125", "decimal_max_places", id="weight-scale"),
        pytest.param("weight_kg", "10000.01", "decimal_max_digits", id="weight-precision"),
        pytest.param("weight_kg", "10000.00", "decimal_whole_digits", id="weight-whole-digits"),
        pytest.param("exercise_order", 32_768, "less_than_equal", id="exercise-order-overflow"),
        pytest.param("set_number", 32_768, "less_than_equal", id="set-number-overflow"),
        pytest.param("reps_completed", 32_768, "less_than_equal", id="reps-overflow"),
    ],
)
def test_rejects_invalid_exercise_log(exercise_log_payload, field, value, error_type):
    exercise_log_payload[field] = value

    with pytest.raises(ValidationError) as exc_info:
        ExerciseLogCreate.model_validate(exercise_log_payload)

    error, = exc_info.value.errors()
    assert error["loc"] == (field,)
    assert error["type"] == error_type
