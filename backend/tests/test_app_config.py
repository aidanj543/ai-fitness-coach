import pytest

from app.core.config import get_app_settings


def test_development_defaults(monkeypatch):
    monkeypatch.delenv("APP_ENV", raising=False)
    monkeypatch.delenv("CORS_ORIGINS", raising=False)

    settings = get_app_settings()

    assert settings.environment == "development"
    assert "http://localhost:5173" in settings.cors_origins
    assert "http://127.0.0.1:5173" in settings.cors_origins


def test_custom_development_origin(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000")

    settings = get_app_settings()

    assert settings.cors_origins == ["http://localhost:3000"]


def test_production_requires_explicit_origins(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("CORS_ORIGINS", raising=False)

    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        get_app_settings()
