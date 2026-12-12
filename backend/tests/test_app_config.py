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


def test_production_accepts_https(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("CORS_ORIGINS", "https://app.example.com")

    settings = get_app_settings()

    assert settings.environment == "production"
    assert settings.cors_origins == ["https://app.example.com"]


@pytest.mark.parametrize(
    "origin",
    [
        "http://app.example.com",
        "http://localhost:5173",
    ],
)
def test_production_rejects_http(monkeypatch, origin):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("CORS_ORIGINS", origin)

    with pytest.raises(ValueError, match="HTTPS"):
        get_app_settings()


@pytest.mark.parametrize(
    "origin",
    [
        " , ",
        "*",
        "https://*.example.com",
        "https://",
        "https://user:password@app.example.com",
        "https://app.example.com/dashboard",
        "https://app.example.com?query=value",
        "https://app.example.com#fragment",
        "https://app.example.com:65536",
        "https://app.example.com:invalid",
        "https://app.example.com,http://localhost:5173",
    ],
)
def test_production_rejects_invalid_origins(monkeypatch, origin):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("CORS_ORIGINS", origin)

    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        get_app_settings()
