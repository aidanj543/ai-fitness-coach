
import pytest
from pydantic import ValidationError

from app.schemas.ai_workout import (
    GeneratedWorkout,
    WorkoutGenerationContext,
)
from app.services.workout_generator import WorkoutGeneratorService


# ---------------------------------------------------------
# Fixtures
# ---------------------------------------------------------

@pytest.fixture
def generation_context():
    return WorkoutGenerationContext(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=45,
        equipment_available=["dumbbells"],
    )


@pytest.fixture
def valid_workout_data():
    return {
        "workout_title": "Beginner Full Body",
        "planned_exercises": [
            {
                "exercise_name": "Bodyweight Squat",
                "number_of_sets": 3,
                "number_of_reps": 10,
                "exercise_order": 1,
            },
            {
                "exercise_name": "Push-up",
                "number_of_sets": 3,
                "number_of_reps": 8,
                "exercise_order": 2,
            },
        ],
    }


# ---------------------------------------------------------
# Fake Providers
# ---------------------------------------------------------

class FakeWorkoutProvider:
    def __init__(self, workout_data):
        self.workout_data = workout_data
        self.received_context = None
        self.call_count = 0

    def generate_workout(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        self.received_context = context
        self.call_count += 1

        return GeneratedWorkout.model_validate(
            self.workout_data
        )


class AlternativeWorkoutProvider:
    def generate_workout(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        return GeneratedWorkout.model_validate(
            {
                "workout_title": "Alternative Full Body",
                "planned_exercises": [
                    {
                        "exercise_name": "Goblet Squat",
                        "number_of_sets": 3,
                        "number_of_reps": 12,
                        "exercise_order": 1,
                    },
                ],
            }
        )


class InvalidWorkoutProvider:
    """
    Deliberately violates the provider contract to verify
    that the service validates output at runtime.
    """

    def generate_workout(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        return {
            "workout_title": "Invalid Workout",
            "planned_exercises": [
                {
                    "exercise_name": "Squat",
                    "number_of_sets": 0,
                    "number_of_reps": 10,
                    "exercise_order": 1,
                }
            ],
        }


# ---------------------------------------------------------
# Test 1 — Valid Workout Generation
# ---------------------------------------------------------

def test_service_returns_valid_workout(
    generation_context,
    valid_workout_data,
):
    provider = FakeWorkoutProvider(valid_workout_data)
    service = WorkoutGeneratorService(provider)

    workout = service.generate(generation_context)

    assert isinstance(workout, GeneratedWorkout)
    assert workout.workout_title == "Beginner Full Body"
    assert len(workout.planned_exercises) == 2

    first_exercise = workout.planned_exercises[0]
    second_exercise = workout.planned_exercises[1]

    assert first_exercise.exercise_name == "Bodyweight Squat"
    assert first_exercise.number_of_sets == 3
    assert first_exercise.number_of_reps == 10
    assert first_exercise.exercise_order == 1

    assert second_exercise.exercise_name == "Push-up"
    assert second_exercise.number_of_sets == 3
    assert second_exercise.number_of_reps == 8
    assert second_exercise.exercise_order == 2

    assert provider.call_count == 1


# ---------------------------------------------------------
# Test 2 — Provider Receives Correct Context
# ---------------------------------------------------------

def test_service_passes_context_to_provider(
    generation_context,
    valid_workout_data,
):
    provider = FakeWorkoutProvider(valid_workout_data)
    service = WorkoutGeneratorService(provider)

    service.generate(generation_context)

    assert provider.received_context is generation_context
    assert provider.received_context.fitness_goal == "build_muscle"
    assert provider.received_context.experience_level == "beginner"
    assert provider.received_context.days_per_week == 3
    assert provider.received_context.session_minutes == 45
    assert provider.received_context.equipment_available == [
        "dumbbells"
    ]
    assert provider.call_count == 1


# ---------------------------------------------------------
# Test 3 — Provider Independence
# ---------------------------------------------------------

def test_service_accepts_different_providers(
    generation_context,
    valid_workout_data,
):
    first_provider = FakeWorkoutProvider(valid_workout_data)
    second_provider = AlternativeWorkoutProvider()

    first_service = WorkoutGeneratorService(first_provider)
    second_service = WorkoutGeneratorService(second_provider)

    first_result = first_service.generate(generation_context)
    second_result = second_service.generate(generation_context)

    assert isinstance(first_result, GeneratedWorkout)
    assert isinstance(second_result, GeneratedWorkout)

    assert first_result.workout_title == "Beginner Full Body"
    assert second_result.workout_title == "Alternative Full Body"

    assert len(first_result.planned_exercises) == 2
    assert len(second_result.planned_exercises) == 1

    assert (
        second_result.planned_exercises[0].exercise_name
        == "Goblet Squat"
    )


# ---------------------------------------------------------
# Test 4 — Reject Invalid Provider Output
# ---------------------------------------------------------

def test_service_rejects_invalid_output(generation_context):
    provider = InvalidWorkoutProvider()
    service = WorkoutGeneratorService(provider)

    with pytest.raises(ValidationError) as exc_info:
        service.generate(generation_context)

    errors = exc_info.value.errors()

    assert any(
        error["loc"]
        == ("planned_exercises", 0, "number_of_sets")
        for error in errors
    )

    assert any(
        error["type"] == "greater_than_equal"
        for error in errors
    )
