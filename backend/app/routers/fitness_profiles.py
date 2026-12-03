from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.fitness_profile import FitnessProfile

from app.schemas.fitness_profile import (
    FitnessProfileCreate,
    FitnessProfileResponse,
    FitnessProfileUpdate,
)

router = APIRouter(
    prefix = "/fitness-profiles",
    tags = ["Fitness Profiles"],
)

@router.post(
    "",
    response_model=FitnessProfileResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_fitness_profile(
    payload: FitnessProfileCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    existing_profile_id = db.scalar(
        select(FitnessProfile.id).where(FitnessProfile.user_id == current_user.id)
    )
    if existing_profile_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Fitness profile already exists",
        )

    profile = FitnessProfile(
        user_id=current_user.id,
        fitness_goal=payload.fitness_goal,
        experience_level=payload.experience_level,
        days_per_week=payload.days_per_week,
        session_minutes=payload.session_minutes,
        equipment_available=payload.equipment_available,
    )

    db.add(profile)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        sqlstate = getattr(exc.orig, "sqlstate", None)
        constraint_name = getattr(
            getattr(exc.orig, "diag", None), "constraint_name", None
        )
        if sqlstate == "23505" and constraint_name == "fitness_profiles_user_id_key":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Fitness profile already exists",
            ) from exc
        raise

    db.refresh(profile)
    return profile


@router.get(
    "/me",
    response_model=FitnessProfileResponse,
    status_code=status.HTTP_200_OK,
)
def get_my_fitness_profile(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    profile = db.scalar(
        select(FitnessProfile).where(FitnessProfile.user_id == current_user.id)
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fitness profile not found",
        )

    return profile


@router.patch(
    "/me",
    response_model=FitnessProfileResponse,
)
def update_my_fitness_profile(
    payload: FitnessProfileUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    profile = db.scalar(
        select(FitnessProfile).where(FitnessProfile.user_id == current_user.id)
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fitness profile not found",
        )

    update_data = payload.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if value is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"{field} cannot be null",
            )

    for field, value in update_data.items():
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    return profile
