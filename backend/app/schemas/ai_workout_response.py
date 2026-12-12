from app.schemas.coaching_explanation import WorkoutCoachingExplanation
from app.schemas.workout_plan import WorkoutPlanResponse


class AIWorkoutGenerationResponse(WorkoutPlanResponse):
    coaching: WorkoutCoachingExplanation
