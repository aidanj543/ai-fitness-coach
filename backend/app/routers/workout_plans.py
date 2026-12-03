from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.workout_plan import WorkoutPlan
from app.models.planned_exercise import PlannedExercise
from app.schemas.workout_plan import (
    WorkoutPlanCreate,
    WorkoutPlanResponse,
)

router = APIRouter(
    prefix="/workout-plans",
    tags=["Workout Plans"],
)

@router.post(
    "",
    response_model=WorkoutPlanResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_workout_plan(
    payload: WorkoutPlanCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    plan = WorkoutPlan(
        user_id=current_user.id,
        workout_title=payload.workout_title,
    )
    for exercise in payload.planned_exercises:
        plan.planned_exercises.append(PlannedExercise(**exercise.model_dump()))

    db.add(plan)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(
            getattr(exc.orig, "diag", None), "constraint_name", None
        )
        if constraint_name == "uq_planned_exercises_workout_plan_id_exercise_order":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Exercise order values must be unique",
            ) from exc
        raise

    db.refresh(plan, attribute_names=["planned_exercises"])
    return plan
