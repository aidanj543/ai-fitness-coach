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
from app.schemas.workout_plan import WorkoutPlanResponse
from app.services.ollama_workout_provider import OllamaWorkoutProvider, WorkoutGenerationError
from app.services.progression_validator import ProgressionValidator
from app.services.workout_generator import WorkoutGeneratorService
from app.services.workout_history_context import WorkoutHistoryContextService
from app.services.workout_persistence import WorkoutPersistenceError, WorkoutPersistenceService
from app.services.workout_validator import WorkoutValidator
from app.core.config import get_ollama_settings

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
    response_model=WorkoutPlanResponse,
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

    try:
        workout = generator.generate(context)
    except WorkoutGenerationError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="AI workout generation is temporarily unavailable") from exc
    except ValidationError as exc:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Invalid generated workout"
        ) from exc

    try:
        workout = WorkoutValidator(EXERCISE_CATALOG).validate(workout, context)
        workout = ProgressionValidator().validate(workout, context)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc

    try:
        return WorkoutPersistenceService().save_generated_workout(db, user_id, workout)
    except WorkoutPersistenceError as exc:
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, str(exc)) from exc
