import uuid
from collections.abc import Sequence
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.exercise_log import ExerciseLog
from app.models.user import User
from app.models.workout_plan import WorkoutPlan
from app.models.workout_session import WorkoutSession
from app.schemas.exercise_log import ExerciseLogCreate, ExerciseLogResponse
from app.schemas.workout_session import (
    WorkoutSessionCreate,
    WorkoutSessionFinish,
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



@router.get(
    "",
    response_model=list[WorkoutSessionResponse],
    status_code=status.HTTP_200_OK,
)
def list_my_workout_sessions(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    query = (
        select(WorkoutSession)
        .where(WorkoutSession.user_id == current_user.id)
        .order_by(
            WorkoutSession.started_at.desc(),
            WorkoutSession.id,
        )
    )

    return db.scalars(query).all()



@router.get(
    "/{session_id}",
    response_model=WorkoutSessionResponse,
    status_code=status.HTTP_200_OK,
)
def get_my_workout_session(
    session_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> WorkoutSession:
    session = db.scalar(
        select(WorkoutSession).where(
            WorkoutSession.id == session_id,
            WorkoutSession.user_id == current_user.id,
        )
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout session not found",
        )
    return session



@router.patch(
    "/{session_id}/finish",
    response_model=WorkoutSessionResponse,
    status_code=status.HTTP_200_OK,
)
def finish_workout_session(
    session_id: uuid.UUID,
    payload: WorkoutSessionFinish,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> WorkoutSession:
    session = db.scalar(
        select(WorkoutSession)
        .where(WorkoutSession.id == session_id, WorkoutSession.user_id == current_user.id)
        .with_for_update()
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout session not found",
        )
    if session.status != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Workout session is already finished",
        )

    session.status = payload.status
    session.ended_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)
    return session



@router.post(
    "/{session_id}/exercise-logs",
    response_model=ExerciseLogResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_exercise_log(
    session_id: uuid.UUID,
    payload: ExerciseLogCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ExerciseLog:
    session = db.scalar(
        select(WorkoutSession)
        .where(WorkoutSession.id == session_id, WorkoutSession.user_id == current_user.id)
        .with_for_update()
    )
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout session not found",
        )
    if session.status != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Workout session is already finished",
        )

    log = ExerciseLog(workout_session_id=session.id, **payload.model_dump())
    db.add(log)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(
            getattr(exc.orig, "diag", None), "constraint_name", None
        )
        if constraint_name == "uq_exercise_logs_session_exercise_set":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This exercise set is already logged",
            ) from exc
        raise

    db.refresh(log)
    return log


@router.get(
    "/{session_id}/exercise-logs",
    response_model=list[ExerciseLogResponse],
    status_code=status.HTTP_200_OK,
)
def list_exercise_logs(
    session_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Sequence[ExerciseLog]:
    owned_session_id = db.scalar(
        select(WorkoutSession.id).where(
            WorkoutSession.id == session_id,
            WorkoutSession.user_id == current_user.id,
        )
    )
    if owned_session_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout session not found",
        )

    query = (
        select(ExerciseLog)
        .where(ExerciseLog.workout_session_id == owned_session_id)
        .order_by(ExerciseLog.exercise_order, ExerciseLog.set_number)
    )
    return db.scalars(query).all()
