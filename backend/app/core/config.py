
import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class OllamaSettings:
    host: str
    model: str
    timeout_seconds: float


def get_ollama_settings() -> OllamaSettings:
    host = os.getenv(
        "OLLAMA_HOST", "http://localhost:11434"
    ).strip()

    model = os.getenv(
        "OLLAMA_MODEL", "qwen3:4b"
    ).strip()

    timeout = float(
        os.getenv("OLLAMA_TIMEOUT_SECONDS", "120")
    )

    if not host:
        raise ValueError("OLLAMA_HOST cannot be empty")

    if not model:
        raise ValueError("OLLAMA_MODEL cannot be empty")

    if not 0 < timeout <= 600:
        raise ValueError(
            "OLLAMA_TIMEOUT_SECONDS must be between 0 and 600"
        )

    return OllamaSettings(
        host=host,
        model=model,
        timeout_seconds=timeout,
    )


@dataclass(frozen=True)
class AppSettings:
    environment: str
    cors_origins: list[str]


def get_app_settings() -> AppSettings:
    environment = os.getenv(
        "APP_ENV", "development"
    ).strip().lower()

    if environment not in {
        "development",
        "test",
        "production",
    }:
        raise ValueError(
            "APP_ENV must be development, test, or production"
        )

    default_origins = (
        "http://localhost:5173,http://127.0.0.1:5173"
        if environment != "production"
        else ""
    )

    origins_value = os.getenv(
        "CORS_ORIGINS", default_origins
    )

    origins = [
        origin.strip().rstrip("/")
        for origin in origins_value.split(",")
        if origin.strip()
    ]

    if environment == "production" and not any(origins):
        raise ValueError("CORS_ORIGINS must be configured in production")

    return AppSettings(environment=environment, cors_origins=origins)
