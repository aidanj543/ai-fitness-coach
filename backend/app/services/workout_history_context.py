
import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.exercise_log import ExerciseLog
from app.models.workout_session import WorkoutSession


class ExerciseHistoryEntry(BaseModel):
    exercise_name: str
    exercise_order: int
    set_number: int
    reps_completed: int
    weight_kg: Decimal | None


class CompletedWorkoutHistoryEntry(BaseModel):
    session_id: uuid.UUID
    started_at: datetime
    ended_at: datetime
    exercises: list[ExerciseHistoryEntry] = Field(
        default_factory=list
    )


class WorkoutHistoryContext(BaseModel):
    workouts: list[CompletedWorkoutHistoryEntry] = Field(
        default_factory=list
    )


class WorkoutHistoryContextService:
    def __init__(self, db: Session):
        self.db = db

    def get_recent_history(
        self,
        user_id: uuid.UUID,
        limit: int = 5,
    ) -> WorkoutHistoryContext:
        if not 1 <= limit <= 5:
            raise ValueError(
                "History limit must be between 1 and 5"
            )

        # Retrieve only this user's completed sessions.
        sessions = self.db.scalars(
            select(WorkoutSession)
            .where(
                WorkoutSession.user_id == user_id,
                WorkoutSession.status == "completed",
                WorkoutSession.ended_at.is_not(None),
            )
            .order_by(
                WorkoutSession.ended_at.desc(),
                WorkoutSession.id,
            )
            .limit(limit)
        ).all()

        if not sessions:
            return WorkoutHistoryContext()

        session_ids = [session.id for session in sessions]

        # Retrieve logs in one query rather than
        # running one query for every workout.
        logs = self.db.scalars(
            select(ExerciseLog)
            .where(
                ExerciseLog.workout_session_id.in_(
                    session_ids
                )
            )
            .order_by(
                ExerciseLog.workout_session_id,
                ExerciseLog.exercise_order,
                ExerciseLog.set_number,
            )
        ).all()

        logs_by_session: dict[
            uuid.UUID, list[ExerciseHistoryEntry]
        ] = {
            session_id: [] for session_id in session_ids
        }

        for log in logs:
            logs_by_session[
                log.workout_session_id
            ].append(
                ExerciseHistoryEntry(
                    exercise_name=log.exercise_name,
                    exercise_order=log.exercise_order,
                    set_number=log.set_number,
                    reps_completed=log.reps_completed,
                    weight_kg=log.weight_kg,
                )
            )

        workouts = [
            CompletedWorkoutHistoryEntry(
                session_id=session.id,
                started_at=session.started_at,
                ended_at=session.ended_at,
                exercises=logs_by_session[session.id],
            )
            for session in sessions
            if session.ended_at is not None
        ]

        return WorkoutHistoryContext(workouts=workouts)
