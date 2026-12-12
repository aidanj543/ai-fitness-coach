from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_app_settings
from app.routers.health import router as health_router
from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.routers.fitness_profiles import router as fitness_profiles_router
from app.routers.workout_plans import router as workout_plans_router
from app.routers.workout_sessions import router as workout_sessions_router
from app.routers.ai_workouts import router as ai_workouts_router

settings = get_app_settings()

app = FastAPI(
    title="AI Fitness Coach API",
    version = "0.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(fitness_profiles_router)
app.include_router(workout_plans_router)
app.include_router(workout_sessions_router)
app.include_router(ai_workouts_router)
app.include_router(health_router)

@app.get("/welcome")
def welcome():
    return {
        "message": "Welcome to the AI Fitness Coach API."
    }
