import uuid

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.planned_exercise import PlannedExercise
from app.models.workout_plan import WorkoutPlan
from app.schemas.ai_workout import GeneratedWorkout
from app.schemas.coaching_explanation import WorkoutCoachingExplanation


class WorkoutPersistenceError(Exception):
    """Raised when an AI workout cannot be persisted."""


class WorkoutPersistenceService:
    def save_generated_workout(
        self,
        db: Session,
        user_id: uuid.UUID,
        workout: GeneratedWorkout,
        coaching: WorkoutCoachingExplanation,
    ) -> WorkoutPlan:
        plan = WorkoutPlan(
            user_id=user_id,
            workout_title=workout.workout_title,
            is_ai_generated=True,
            coaching_explanation=coaching.model_dump(mode="json"),
        )
        for exercise in workout.planned_exercises:
            plan.planned_exercises.append(PlannedExercise(**exercise.model_dump()))

        try:
            db.add(plan)
            db.commit()
            db.refresh(plan, attribute_names=["planned_exercises"])
        except SQLAlchemyError as exc:
            db.rollback()
            raise WorkoutPersistenceError("Could not save the generated workout") from exc

        return plan
