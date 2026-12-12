import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest
from ollama import Client

from app.schemas.ai_workout import GeneratedWorkout, WorkoutGenerationContext
from app.services.ollama_workout_provider import (
    OllamaWorkoutProvider,
    WorkoutGenerationError,
)
from app.services.workout_history_context import (
    CompletedWorkoutHistoryEntry,
    ExerciseHistoryEntry,
    WorkoutHistoryContext,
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


def test_provider_sends_completed_workout_history(fake_client, context):
    started_at = datetime(2026, 12, 10, 18, tzinfo=timezone.utc)
    session_id = uuid4()
    context.workout_history = WorkoutHistoryContext(
        workouts=[
            CompletedWorkoutHistoryEntry(
                session_id=session_id,
                started_at=started_at,
                ended_at=started_at + timedelta(minutes=45),
                exercises=[
                    ExerciseHistoryEntry(
                        exercise_name="Goblet Squat",
                        exercise_order=1,
                        set_number=1,
                        reps_completed=12,
                        weight_kg="20.00",
                    )
                ],
            )
        ]
    )

    OllamaWorkoutProvider(fake_client).generate_workout(context)

    messages = fake_client.chat.call_args.kwargs["messages"]
    system_prompt = messages[0]["content"]
    user_data = json.loads(messages[1]["content"])
    assert "workout_history" in system_prompt
    assert "previously performed exercises" in system_prompt
    workout, = user_data["workout_history"]["workouts"]
    assert workout["session_id"] == str(session_id)
    exercise, = workout["exercises"]
    assert exercise["exercise_name"] == "Goblet Squat"
    assert exercise["reps_completed"] == 12
    assert exercise["weight_kg"] == "20.00"


def test_provider_supports_empty_workout_history(fake_client, context):
    result = OllamaWorkoutProvider(fake_client).generate_workout(context)

    messages = fake_client.chat.call_args.kwargs["messages"]
    user_data = json.loads(messages[1]["content"])
    assert user_data["workout_history"]["workouts"] == []
    assert "When workout_history is empty" in messages[0]["content"]
    assert "generate from the fitness profile alone" in messages[0]["content"]
    assert isinstance(result, GeneratedWorkout)


def test_provider_preserves_output_schema(fake_client, context):
    OllamaWorkoutProvider(fake_client).generate_workout(context)

    kwargs = fake_client.chat.call_args.kwargs
    assert kwargs["format"] == GeneratedWorkout.model_json_schema()
    assert kwargs["stream"] is False
    assert kwargs["think"] is False


def test_provider_instructs_conservative_progression(fake_client, context):
    OllamaWorkoutProvider(fake_client).generate_workout(context)

    system_prompt = fake_client.chat.call_args.kwargs["messages"][0]["content"]
    assert "comparable recorded sets show consistent performance" in system_prompt
    assert "gradual progression" in system_prompt
    assert "When completed reps drop across sets" in system_prompt
    assert "avoid automatically increasing the workload" in system_prompt


def test_provider_includes_progression_limits(fake_client, context):
    started = datetime(2026, 12, 10, 18, tzinfo=timezone.utc)
    context.workout_history = WorkoutHistoryContext(
        workouts=[
            CompletedWorkoutHistoryEntry(
                session_id=uuid4(),
                started_at=started,
                ended_at=started + timedelta(minutes=30),
                exercises=[
                    ExerciseHistoryEntry(
                        exercise_name="Goblet Squat",
                        exercise_order=1,
                        set_number=1,
                        reps_completed=12,
                        weight_kg="20.00",
                    ),
                ],
            ),
        ],
    )

    OllamaWorkoutProvider(fake_client).generate_workout(context)

    system_prompt = fake_client.chat.call_args.kwargs["messages"][0]["content"]
    assert '"max_sets": 2' in system_prompt
    assert '"max_reps": 14' in system_prompt
    assert "Never exceed these limits" in system_prompt
