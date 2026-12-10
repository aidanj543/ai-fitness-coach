
from unittest.mock import Mock

import pytest

from app.core.config import get_ollama_settings
from app.routers import ai_workouts
from app.services.workout_generator import WorkoutGeneratorService


def test_ollama_settings_defaults(monkeypatch):
    monkeypatch.delenv("OLLAMA_HOST", raising=False)
    monkeypatch.delenv("OLLAMA_MODEL", raising=False)
    monkeypatch.delenv("OLLAMA_TIMEOUT_SECONDS", raising=False)

    settings = get_ollama_settings()

    assert settings.host == "http://localhost:11434"
    assert settings.model == "qwen3:4b"
    assert settings.timeout_seconds == 120.0


def test_ollama_settings_from_environment(monkeypatch):
    monkeypatch.setenv("OLLAMA_HOST", "http://localhost:11500")
    monkeypatch.setenv("OLLAMA_MODEL", "gemma3:4b")
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "180")

    settings = get_ollama_settings()

    assert settings.host == "http://localhost:11500"
    assert settings.model == "gemma3:4b"
    assert settings.timeout_seconds == 180.0


@pytest.mark.parametrize(
    "timeout",
    ["0", "-1", "601", "abc"],
)
def test_ollama_rejects_invalid_timeout(monkeypatch, timeout):
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", timeout)

    with pytest.raises(ValueError):
        get_ollama_settings()


def test_generator_uses_environment_configuration(monkeypatch):
    monkeypatch.setenv("OLLAMA_HOST", "http://localhost:11500")
    monkeypatch.setenv("OLLAMA_MODEL", "gemma3:4b")
    monkeypatch.setenv("OLLAMA_TIMEOUT_SECONDS", "180")

    fake_client = Mock()

    client_factory = Mock(return_value=fake_client)

    monkeypatch.setattr(
        ai_workouts,
        "Client",
        client_factory,
    )

    generator = ai_workouts.get_workout_generator()

    assert isinstance(generator, WorkoutGeneratorService)
    assert generator.provider.client is fake_client
    assert generator.provider.model == "gemma3:4b"

    client_factory.assert_called_once_with(
        host="http://localhost:11500",
        timeout=180.0,
    )

    assert (
        generator.provider.exercise_catalog
        is ai_workouts.EXERCISE_CATALOG
    )
