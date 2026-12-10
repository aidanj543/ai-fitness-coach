from collections.abc import Mapping, Set

from app.schemas.ai_workout import (
    GeneratedWorkout,
    WorkoutGenerationContext,
)


class WorkoutValidator:
    def __init__(self, exercise_catalog: Mapping[str, Set[str]]) -> None:
        self.exercise_catalog = exercise_catalog

    def validate(
        self,
        workout: GeneratedWorkout,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:

        available_equipment = {equipment.casefold() for equipment in context.equipment_available}

        for exercise in workout.planned_exercises:
            required_equipment = self.exercise_catalog.get(exercise.exercise_name)

            if required_equipment is None:
                raise ValueError(f"Exercise not in catalog: {exercise.exercise_name}")

            if not all(equipment.casefold() in available_equipment for equipment in required_equipment):
                raise ValueError(f"Required equipment unavailable for: {exercise.exercise_name}")

        return workout
