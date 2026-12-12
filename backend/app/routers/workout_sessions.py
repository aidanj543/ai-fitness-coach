from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.workout_plan import WorkoutPlan
from app.models.workout_session import WorkoutSession
from app.schemas.workout_session import (
    WorkoutSessionCreate,
    WorkoutSessionResponse,
)

router = APIRouter(
    prefix="/workout-sessions",
    tags=["Workout Sessions"],
)


@router.post(
    "",
    response_model=WorkoutSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_workout_session(
    payload: WorkoutSessionCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> WorkoutSession:
    if payload.workout_plan_id is not None:
        plan_id = db.scalar(
            select(WorkoutPlan.id).where(
                WorkoutPlan.id == payload.workout_plan_id,
                WorkoutPlan.user_id == current_user.id,
            )
        )
        if plan_id is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout plan not found",
            )

    session = WorkoutSession(
        user_id=current_user.id,
        workout_plan_id=payload.workout_plan_id,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session
