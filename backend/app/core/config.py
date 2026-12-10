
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
