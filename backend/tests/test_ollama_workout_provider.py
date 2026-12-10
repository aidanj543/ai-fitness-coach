import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from ollama import Client

from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext
from app.services.ollama_workout_provider import (
    OllamaWorkoutProvider,
    WorkoutGenerationError,
)


@pytest.fixture
def context():
    return WorkoutGenerationContext(
        fitness_goal="build_muscle",
        experience_level="beginner",
        days_per_week=3,
        session_minutes=45,
        equipment_available=["dumbbells"],
    )


@pytest.fixture
def generated_data():
    return {
        "workout_title": "Beginner Strength",
        "planned_exercises": [
            {
                "exercise_name": "Goblet Squat",
                "number_of_sets": 3,
                "number_of_reps": 10,
                "exercise_order": 1,
            },
        ],
    }


@pytest.fixture
def fake_client(generated_data):
    client = Mock(spec=Client)
    client.chat.return_value = SimpleNamespace(
        message=SimpleNamespace(content=json.dumps(generated_data))
    )
    return client


def test_ollama_provider_returns_valid_workout(fake_client, context, generated_data):
    result = OllamaWorkoutProvider(fake_client).generate_workout(context)

    assert isinstance(result, GeneratedWorkout)
    assert result.model_dump() == generated_data
    fake_client.chat.assert_called_once()
    kwargs = fake_client.chat.call_args.kwargs
    assert kwargs["model"] == "qwen3:4b"
    assert kwargs["format"] == GeneratedWorkout.model_json_schema()
    assert kwargs["stream"] is False


def test_ollama_provider_rejects_malformed_json(fake_client, context):
    fake_client.chat.return_value.message.content = "{"

    with pytest.raises(WorkoutGenerationError, match="invalid workout output"):
        OllamaWorkoutProvider(fake_client).generate_workout(context)


def test_ollama_provider_rejects_invalid_exercise_sets(fake_client, context, generated_data):
    generated_data["planned_exercises"][0]["number_of_sets"] = 0
    fake_client.chat.return_value.message.content = json.dumps(generated_data)

    with pytest.raises(WorkoutGenerationError, match="invalid workout output"):
        OllamaWorkoutProvider(fake_client).generate_workout(context)


@pytest.mark.parametrize("content", [None, "", "   "])
def test_ollama_provider_rejects_missing_content(fake_client, context, content):
    fake_client.chat.return_value.message.content = content

    with pytest.raises(WorkoutGenerationError, match="empty workout output"):
        OllamaWorkoutProvider(fake_client).generate_workout(context)


def test_ollama_provider_wraps_connection_failure(fake_client, context):
    connection_error = ConnectionError("Connection refused")
    fake_client.chat.side_effect = connection_error

    with pytest.raises(WorkoutGenerationError, match="Could not connect to Ollama") as error:
        OllamaWorkoutProvider(fake_client).generate_workout(context)

    assert error.value.__cause__ is connection_error


def test_ollama_provider_sends_fitness_context(fake_client, context):
    OllamaWorkoutProvider(fake_client).generate_workout(context)

    messages = fake_client.chat.call_args.kwargs["messages"]
    user_message, = [message for message in messages if message["role"] == "user"]
    assert json.loads(user_message["content"]) == context.model_dump(mode="json")


def test_ollama_provider_passes_configured_model(fake_client, context):
    OllamaWorkoutProvider(fake_client, model="llama3.2:3b").generate_workout(context)

    assert fake_client.chat.call_args.kwargs["model"] == "llama3.2:3b"
