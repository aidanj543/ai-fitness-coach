from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.fitness_profile import (
    FitnessProfileCreate,
    FitnessProfileResponse,
    FitnessProfileUpdate,
)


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
    assert error["type"] == "greater_than_equal"


def test_missing_equipment_defaults_to_empty_list():
    profile = FitnessProfileCreate(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=4,
        session_minutes=60,
    )

    assert profile.equipment_available == []


def test_fitness_profile_update_allows_empty_payload():
    assert FitnessProfileUpdate().model_dump(exclude_unset=True) == {}


@pytest.mark.parametrize("equipment", [["dumbbells"], [], None])
def test_fitness_profile_update_preserves_explicit_equipment(equipment):
    update = FitnessProfileUpdate(equipment_available=equipment)

    assert update.model_dump(exclude_unset=True) == {"equipment_available": equipment}


@pytest.mark.parametrize(
    ("field", "value", "location"),
    [
        ("fitness_goal", "unknown", ("fitness_goal",)),
        ("experience_level", "expert", ("experience_level",)),
        ("days_per_week", 0, ("days_per_week",)),
        ("days_per_week", 8, ("days_per_week",)),
        ("session_minutes", 0, ("session_minutes",)),
        ("session_minutes", 301, ("session_minutes",)),
        ("equipment_available", [42], ("equipment_available", 0)),
    ],
)
def test_fitness_profile_update_rejects_invalid_fields(field, value, location):
    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileUpdate.model_validate({field: value})

    assert exc_info.value.errors()[0]["loc"] == location


@pytest.fixture
def fitness_profile_response_data():
    return {
        "id": uuid4(),
        "user_id": uuid4(),
        "fitness_goal": "build_muscle",
        "experience_level": "beginner",
        "days_per_week": 4,
        "session_minutes": 60,
        "equipment_available": ["dumbbells"],
        "updated_at": datetime(2025, 1, 1, tzinfo=timezone.utc),
    }


def test_fitness_profile_response_loads_from_attributes(fitness_profile_response_data):
    record = SimpleNamespace(**fitness_profile_response_data)

    response = FitnessProfileResponse.model_validate(record)

    assert response.model_dump() == fitness_profile_response_data


@pytest.mark.parametrize("field", ["id", "user_id", "equipment_available", "updated_at"])
def test_fitness_profile_response_requires_fields(fitness_profile_response_data, field):
    del fitness_profile_response_data[field]

    with pytest.raises(ValidationError) as exc_info:
        FitnessProfileResponse.model_validate(fitness_profile_response_data)

    error = exc_info.value.errors()[0]
    assert error["loc"] == (field,)
    assert error["type"] == "missing"
