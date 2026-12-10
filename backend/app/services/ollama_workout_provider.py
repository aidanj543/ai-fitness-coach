
from ollama import Client
from pydantic import ValidationError

from app.schemas.ai_workout import (
    GeneratedWorkout,
    WorkoutGenerationContext,
)


class WorkoutGenerationError(Exception):
    """Raised when workout generation fails."""


class OllamaWorkoutProvider:
    def __init__(
        self,
        client: Client,
        model: str = "qwen3:4b",
    ):
        self.client = client
        self.model = model

    def generate_workout(
        self,
        context: WorkoutGenerationContext,
    ) -> GeneratedWorkout:
        instructions = (
            "Generate one workout session for the supplied fitness profile. "
            "Tailor exercise selection, sets, and reps to the fitness goal, "
            "experience level, and weekly training frequency. Fit the workout "
            "within the session duration and use only the listed equipment. "
            "If no equipment is listed, use bodyweight exercises. "
            "Return only a JSON object matching the supplied schema. Include "
            "a workout title and 1 to 12 exercises with positive integer sets "
            "and reps. List exercises in execution order and number them "
            "consecutively starting at 1."
        )

        try:
            response = self.client.chat(
                model=self.model,
                messages=[
                    {"role": "system", "content": instructions},
                    {"role": "user", "content": context.model_dump_json()},
                ],
                format=GeneratedWorkout.model_json_schema(),
                stream=False,
                think=False,
                options={
                    "num_ctx":4096,
                    "num_predict":1024,
                    "temperature":0.3,
                }
            )
        except ConnectionError as exc:
            raise WorkoutGenerationError("Could not connect to Ollama.") from exc

        content = response.message.content

        if not content or not content.strip():
            raise WorkoutGenerationError("Ollama returned empty workout output.")

        try:
            return GeneratedWorkout.model_validate_json(content)
        except ValidationError as exc:
            raise WorkoutGenerationError("Ollama returned invalid workout output.") from exc
