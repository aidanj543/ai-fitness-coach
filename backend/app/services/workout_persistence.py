
import uuid

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.workout_plan import WorkoutPlan
from app.models.planned_exercise import PlannedExercise
from app.schemas.ai_workout import GeneratedWorkout


class WorkoutPersistenceError(Exception):
    """Raised when an AI workout cannot be persisted."""


class WorkoutPersistenceService:

    def save_generated_workout(
        self,
        db: Session,
        user_id: uuid.UUID,
        workout: GeneratedWorkout,
    ) -> WorkoutPlan:

        plan = WorkoutPlan(
            user_id=user_id,
            workout_title=workout.workout_title,
            is_ai_generated=True,
        )
        for exercise in workout.planned_exercises:
            plan.planned_exercises.append(PlannedExercise(**exercise.model_dump()))

        try:
            db.add(plan)
            db.commit()
        except SQLAlchemyError as exc:
            db.rollback()
            raise WorkoutPersistenceError("Could not save the generated workout") from exc

        db.refresh(plan, attribute_names=["planned_exercises"])
        return plan
