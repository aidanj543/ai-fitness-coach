import pytest

from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout, WorkoutGenerationContext
from app.services.workout_validator import WorkoutValidator


@pytest.fixture
def validator():
    return WorkoutValidator({
        "Bodyweight squat": set(),
        "Dumbbell curl": {"dumbbells"},
        "Dumbbell bench press": {"dumbbells", "Bench"},
        "Barbell squat": {"barbell"},
    })


def make_workout(*exercise_names):
    return GeneratedWorkout(
        workout_title="Test workout",
        planned_exercises=[
            GeneratedExercise(
                exercise_name=name,
                number_of_sets=3,
                number_of_reps=10,
                exercise_order=order,
            )
            for order, name in enumerate(exercise_names, start=1)
        ],
    )


def make_context(equipment):
    return WorkoutGenerationContext(
        fitness_goal="general_fitness",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=30,
        equipment_available=equipment,
    )


@pytest.mark.parametrize(
    ("exercise_name", "equipment"),
    [
        pytest.param("Bodyweight squat", [], id="bodyweight-without-equipment"),
        pytest.param("Dumbbell curl", ["dumbbells"], id="curl-with-dumbbells"),
        pytest.param(
            "Dumbbell bench press", ["DUMBBELLS", "bench"], id="equipment-capitalization"
        ),
    ],
)
def test_accepts_compatible_workout(validator, exercise_name, equipment):
    workout = make_workout(exercise_name)

    assert validator.validate(workout, make_context(equipment)) is workout


@pytest.mark.parametrize(
    ("exercise_names", "error"),
    [
        pytest.param(
            ("Dumbbell bench press",),
            "Required equipment unavailable for: Dumbbell bench press",
            id="bench-press-without-bench",
        ),
        pytest.param(
            ("Barbell squat",),
            "Required equipment unavailable for: Barbell squat",
            id="barbell-squat-without-barbell",
        ),
        pytest.param(
            ("Unknown exercise",),
            "Exercise not in catalog: Unknown exercise",
            id="unknown-exercise",
        ),
        pytest.param(
            ("Dumbbell curl", "Barbell squat"),
            "Required equipment unavailable for: Barbell squat",
            id="mixed-workout",
        ),
    ],
)
def test_rejects_entire_incompatible_workout(validator, exercise_names, error):
    workout = make_workout(*exercise_names)
    original_workout = workout.model_dump()

    with pytest.raises(ValueError, match=f"^{error}$"):
        validator.validate(workout, make_context(["dumbbells"]))

    assert workout.model_dump() == original_workout
