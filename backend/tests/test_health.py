from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.main import app

client = TestClient(app)


def test_health_returns_healthy():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "ai-fitness-coach-api",
    }


@patch("app.routers.health.engine")
def test_ready_when_database_is_available(mock_engine):
    mock_connection = MagicMock()
    mock_engine.connect.return_value.__enter__.return_value = mock_connection

    response = client.get("/ready")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "database": "connected",
    }
    mock_connection.execute.assert_called_once()
    assert str(mock_connection.execute.call_args.args[0]) == "SELECT 1"


@patch("app.routers.health.engine")
def test_ready_when_database_is_unavailable(mock_engine):
    mock_engine.connect.side_effect = SQLAlchemyError("Private connection details")

    response = client.get("/ready")

    assert response.status_code == 503
    assert response.json() == {
        "status": "not_ready",
        "database": "unavailable",
    }
