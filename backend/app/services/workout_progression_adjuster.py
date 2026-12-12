from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext
from app.services.progression_validator import ProgressionValidator


class WorkoutProgressionAdjuster:
    def adjust(
        self,
        workout: GeneratedWorkout,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        adjusted = workout.model_copy(deep=True)
        limits = ProgressionValidator().get_progression_limits(context)

        for exercise in adjusted.planned_exercises:
            name = exercise.exercise_name.strip().casefold()
            exercise_limits = limits.get(name)
            if exercise_limits is None:
                continue

            exercise.number_of_sets = min(
                exercise.number_of_sets, exercise_limits["max_sets"]
            )
            exercise.number_of_reps = min(
                exercise.number_of_reps, exercise_limits["max_reps"]
            )

        return adjusted
