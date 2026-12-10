
from ollama import Client

from app.schemas.ai_workout import (
    GeneratedWorkout,
    WorkoutGenerationContext,
)


context = WorkoutGenerationContext(
    fitness_goal="build_muscle",
    experience_level="beginner",
    days_per_week=3,
    session_minutes=45,
    equipment_available=["dumbbells"],
)

client = Client(host="http://localhost:11434")

system_instruction = (
    "Generate one workout session tailored to the user's fitness goal and experience level. "
    "Choose exercises that use only the available equipment or body weight, and select "
    "sets and reps that fit the session length, including rest. Use the weekly training "
    "frequency to guide the session's training volume. "
    "Return only a JSON object with workout_title and planned_exercises. Include 1 to 12 "
    "exercises, each with exercise_name, positive integers for number_of_sets and "
    "number_of_reps, and consecutive exercise_order values starting at 1."
)

response = client.chat(
    model="qwen3:4b",
    messages=[
        {"role": "system", "content": system_instruction},
        {"role": "user", "content": context.model_dump_json()},
    ],
    format=GeneratedWorkout.model_json_schema(),
    stream=False,
)

response_content = response.message.content

validated_workout = GeneratedWorkout.model_validate_json(response_content)

print(validated_workout)
