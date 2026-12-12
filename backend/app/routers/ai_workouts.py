import logging

from fastapi import APIRouter, Depends, HTTPException, status
from ollama import Client
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.fitness_profile import FitnessProfile
from app.models.user import User
from app.schemas.ai_workout import WorkoutGenerationContext
from app.schemas.ai_workout_response import AIWorkoutGenerationResponse
from app.schemas.workout_plan import WorkoutPlanResponse
from app.services.coaching_explanation import CoachingExplanationService
from app.services.ollama_workout_provider import OllamaWorkoutProvider, WorkoutGenerationError
from app.services.progression_validator import ProgressionValidator
from app.services.workout_generator import WorkoutGeneratorService
from app.services.workout_history_context import WorkoutHistoryContextService
from app.services.workout_persistence import WorkoutPersistenceError, WorkoutPersistenceService
from app.services.workout_progression_adjuster import WorkoutProgressionAdjuster
from app.services.workout_validator import WorkoutValidator
from app.core.config import get_ollama_settings

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/ai-workouts",
    tags=["AI Workouts"],
)

EXERCISE_CATALOG = {
    "Bodyweight Squat": frozenset(),
    "Reverse Lunge": frozenset(),
    "Push-Up": frozenset(),
    "Glute Bridge": frozenset(),
    "Dead Bug": frozenset(),
    "Bird Dog": frozenset(),
    "Dumbbell Curl": frozenset({"dumbbells"}),
    "Dumbbell Row": frozenset({"dumbbells"}),
    "Dumbbell Romanian Deadlift": frozenset({"dumbbells"}),
    "Goblet Squat": frozenset({"dumbbells"}),
    "Dumbbell Bench Press": frozenset({"dumbbells", "bench"}),
    "Barbell Squat": frozenset({"barbell", "squat rack"}),
}

MAX_GENERATION_ATTEMPTS = 2


def get_workout_generator() -> WorkoutGeneratorService:
    settings = get_ollama_settings()

    client = Client(
        host=settings.host,
        timeout=settings.timeout_seconds,
    )

    provider = OllamaWorkoutProvider(
        client=client,
        model=settings.model,
        exercise_catalog=EXERCISE_CATALOG,
    )

    return WorkoutGeneratorService(provider)



@router.post(
    "/generate",
    status_code=status.HTTP_201_CREATED,
    response_model=AIWorkoutGenerationResponse,
)
def generate_ai_workout(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    generator: WorkoutGeneratorService = Depends(get_workout_generator),
):
    user_id = current_user.id
    profile = db.scalar(select(FitnessProfile).where(FitnessProfile.user_id == user_id))
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Fitness profile not found")

    history_service = WorkoutHistoryContextService(db)
    workout_history = history_service.get_recent_history(
        user_id=current_user.id,
        limit=5,
    )

    context = WorkoutGenerationContext(
        fitness_goal=profile.fitness_goal,
        experience_level=profile.experience_level,
        days_per_week=profile.days_per_week,
        session_minutes=profile.session_minutes,
        equipment_available=profile.equipment_available,
        workout_history=workout_history,
    )

    workout_validator = WorkoutValidator(EXERCISE_CATALOG)
    progression_validator = ProgressionValidator()
    validated_workout = None
    last_validation_error = None
    for _ in range(MAX_GENERATION_ATTEMPTS):
        try:
            workout = generator.generate(context)
        except WorkoutGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI workout generation is temporarily unavailable",
            ) from exc
        except ValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Invalid generated workout",
            ) from exc

        try:
            workout = workout_validator.validate(workout, context)
            workout = WorkoutProgressionAdjuster().adjust(workout, context)
            validated_workout = progression_validator.validate(workout, context)
            break
        except ValueError as exc:
            last_validation_error = exc

    if validated_workout is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(last_validation_error) if last_validation_error else "Invalid generated workout",
        ) from last_validation_error

    # Prepare explanations before committing so a failure cannot create a saved plan.
    try:
        coaching = CoachingExplanationService().explain(validated_workout, context)
    except Exception as exc:
        logger.exception("Failed to prepare coaching explanations")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not prepare workout coaching",
        ) from exc

    try:
        saved_workout = WorkoutPersistenceService().save_generated_workout(
            db=db,
            user_id=user_id,
            workout=validated_workout,
            coaching=coaching,
        )
    except WorkoutPersistenceError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    saved_response = WorkoutPlanResponse.model_validate(saved_workout)
    return AIWorkoutGenerationResponse(
        **saved_response.model_dump(),
        coaching=coaching,
    )
