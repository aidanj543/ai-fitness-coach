import pytest
from pydantic import ValidationError

from app.schemas.fitness_profile import FitnessProfileCreate


def test_valid_fitness_profile_create():
    profile = FitnessProfileCreate(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=4,
        session_minutes=60,
        equipment_available=["dumbbells"],
    )

    assert profile.days_per_week == 4
    assert profile.session_minutes == 60
    assert profile.equipment_available == ["dumbbells"]


def test_invalid_training_frequency():
    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileCreate(
            fitness_goal="build_muscle",
            experience_level="beginner",
            days_per_week=0,
            session_minutes=60,
            equipment_available=["dumbbells"],
        )

    assert exc_info.value.errors()[0]["loc"] == ("days_per_week",)


def test_too_many_training_days():
    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileCreate(
            fitness_goal="build_muscle",
            experience_level="beginner",
            days_per_week=8,
            session_minutes=60,
            equipment_available=["dumbbells"],
        )

    assert exc_info.value.errors()[0]["loc"] == ("days_per_week",)
    assert exc_info.value.errors()[0]["type"] == "less_than_equal"

def test_invalid_experience_level():
    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileCreate(
            fitness_goal="build_muscle",
            experience_level="expert",
            days_per_week=4,
            session_minutes=60,
            equipment_available=["dumbbells"],
        )

    assert exc_info.value.errors()[0]["loc"] == ("experience_level",)
    assert exc_info.value.errors()[0]["type"] == "literal_error"


@pytest.mark.parametrize("session_minutes", [0, -1])
def test_invalid_session_length(session_minutes):
    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileCreate(
            fitness_goal="build_muscle",
            experience_level="beginner",
            days_per_week=4,
            session_minutes=session_minutes,
            equipment_available=["dumbbells"],
        )

    error = exc_info.value.errors()[0]
    assert error["loc"] == ("session_minutes",)
    assert error["type"] == "greater_than"


def test_missing_equipment_defaults_to_empty_list():
    profile = FitnessProfileCreate(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=4,
        session_minutes=60,
    )

    assert profile.equipment_available == []
