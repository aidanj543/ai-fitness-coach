from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext


class ProgressionValidator:
    def __init__(
        self,
        max_additional_sets: int = 1,
        max_additional_reps: int = 2,
    ) -> None:
        if max_additional_sets < 0 or max_additional_reps < 0:
            raise ValueError("Progression allowances must be nonnegative")
        self.max_additional_sets = max_additional_sets
        self.max_additional_reps = max_additional_reps

    def validate(
        self,
        workout: GeneratedWorkout,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        # History is ordered newest first. Use the first session containing each exercise.
        recent_exercises: dict[str, list[int]] = {}
        for session in context.workout_history.workouts:
            grouped: dict[str, list[int]] = {}
            for log in session.exercises:
                name = log.exercise_name.strip().casefold()
                grouped.setdefault(name, []).append(log.reps_completed)
            for name, reps in grouped.items():
                recent_exercises.setdefault(name, reps)

        for exercise in workout.planned_exercises:
            name = exercise.exercise_name.strip().casefold()
            previous_reps = recent_exercises.get(name)
            if not previous_reps:
                continue

            allowed_sets = len(previous_reps) + self.max_additional_sets
            allowed_reps = max(previous_reps) + self.max_additional_reps
            if exercise.number_of_sets > allowed_sets:
                raise ValueError(
                    f"Excessive set progression for {exercise.exercise_name}: "
                    f"maximum {allowed_sets} sets"
                )
            if exercise.number_of_reps > allowed_reps:
                raise ValueError(
                    f"Excessive rep progression for {exercise.exercise_name}: "
                    f"maximum {allowed_reps} reps"
                )

        return workout
