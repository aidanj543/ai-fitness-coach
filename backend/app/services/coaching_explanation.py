from statistics import median_low

from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext
from app.schemas.coaching_explanation import (
    ExerciseCoachingExplanation,
    WorkoutCoachingExplanation,
)


class CoachingExplanationService:
    def explain(
        self,
        workout: GeneratedWorkout,
        context: WorkoutGenerationContext,
    ) -> WorkoutCoachingExplanation:
        history = context.workout_history.workouts
        if history:
            summary = (
                "This workout was generated using your fitness "
                "profile and recent completed workout history."
            )
        else:
            summary = (
                "This workout was generated from your fitness "
                "profile. As you complete workouts, future "
                "recommendations can use your recorded performance."
            )

        sessions = sorted(history, key=lambda session: session.ended_at, reverse=True)
        recent_exercises: dict[str, list[int]] = {}
        for session in sessions:
            grouped: dict[str, list[int]] = {}
            for log in session.exercises:
                name = log.exercise_name.strip().casefold()
                grouped.setdefault(name, []).append(log.reps_completed)
            for name, reps in grouped.items():
                recent_exercises.setdefault(name, reps)

        explanations = []
        for exercise in workout.planned_exercises:
            name = exercise.exercise_name.strip().casefold()
            previous_reps = recent_exercises.get(name)
            if not previous_reps:
                explanation = (
                    "No recent completed sets were found for this "
                    "exercise. The recommendation was generated "
                    "using your fitness profile."
                )
            elif all(reps == 0 for reps in previous_reps):
                explanation = (
                    "Your latest recorded session for this "
                    "exercise contains no completed repetitions. "
                    "There is not enough performance information "
                    "to establish a progression baseline."
                )
            else:
                previous_sets = len(previous_reps)
                typical_reps = int(median_low(previous_reps))
                current_sets = exercise.number_of_sets
                current_reps = exercise.number_of_reps
                explanation = (
                    f"Your latest session for this exercise had {previous_sets} "
                    f"recorded sets and a baseline of {typical_reps} reps per set. "
                    f"This workout plans {current_sets} sets of {current_reps} reps."
                )

            explanations.append(
                ExerciseCoachingExplanation(
                    exercise_name=exercise.exercise_name,
                    exercise_order=exercise.exercise_order,
                    explanation=explanation,
                )
            )

        return WorkoutCoachingExplanation(summary=summary, exercises=explanations)
