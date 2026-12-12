from app.schemas.ai_workout import GeneratedExercise, GeneratedWorkout
from app.services.progression_validator import ProgressionValidator
from app.services.workout_progression_adjuster import WorkoutProgressionAdjuster
from test_progression_validator import make_context


def test_adjusts_excessive_goblet_squat_reps():
    context = make_context([3, 3, 3])
    workout = GeneratedWorkout(
        workout_title="Strength Session",
        planned_exercises=[
            GeneratedExercise(
                exercise_name="Goblet Squat",
                number_of_sets=3,
                number_of_reps=10,
                exercise_order=1,
            )
        ],
    )

    adjusted = WorkoutProgressionAdjuster().adjust(workout, context)

    assert adjusted.planned_exercises[0].number_of_reps == 5
    assert workout.planned_exercises[0].number_of_reps == 10
    assert ProgressionValidator().validate(adjusted, context) is adjusted
