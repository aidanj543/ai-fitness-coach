from statistics import median_low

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

    def get_progression_limits(
        self,
        context: WorkoutGenerationContext,
    ) -> dict[str, dict[str, int]]:
        limits: dict[str, dict[str, int]] = {}
        seen_exercises: set[str] = set()
        sessions = sorted(
            context.workout_history.workouts,
            key=lambda session: session.ended_at,
            reverse=True,
        )
        for session in sessions:
            grouped: dict[str, list[int]] = {}
            for log in session.exercises:
                name = log.exercise_name.strip().casefold()
                grouped.setdefault(name, []).append(log.reps_completed)

            for name, reps in grouped.items():
                if name in seen_exercises:
                    continue
                seen_exercises.add(name)

                if not reps or all(value == 0 for value in reps):
                    continue
                limits[name] = {
                    "max_sets": len(reps) + self.max_additional_sets,
                    "max_reps": int(median_low(reps)) + self.max_additional_reps,
                }
        return limits

    def validate(
        self,
        workout: GeneratedWorkout,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        # Select the most recently completed session containing each exercise.
        recent_exercises: dict[str, list[int]] = {}
        sessions = sorted(
            context.workout_history.workouts,
            key=lambda session: session.ended_at,
            reverse=True,
        )
        for session in sessions:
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

            previous_sets = len(previous_reps)
            allowed_sets = previous_sets + self.max_additional_sets
            if all(reps == 0 for reps in previous_reps):
                raise ValueError(
                    f"Insufficient completed repetitions for {exercise.exercise_name}: "
                    "cannot determine a progression baseline"
                )

            if exercise.number_of_sets > allowed_sets:
                raise ValueError(
                    f"Excessive set progression for {exercise.exercise_name}: "
                    f"maximum {allowed_sets} sets"
                )

            typical_reps = int(median_low(previous_reps))
            allowed_reps = typical_reps + self.max_additional_reps
            if exercise.number_of_reps > allowed_reps:
                raise ValueError(
                    f"Excessive rep progression for {exercise.exercise_name}: "
                    f"maximum {allowed_reps} reps"
                )

        return workout
