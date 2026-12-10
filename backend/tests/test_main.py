
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_home_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Public Intelligence Platform API is running!",
        "status": "success",
    }


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
    }


@patch("main.engine.connect")
def test_database_health_connected(mock_connect):
    mock_connection = MagicMock()
    mock_connect.return_value.__enter__.return_value = mock_connection

    response = client.get("/db-health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "connected",
        "database": "pip_database",
    }
    mock_connection.execute.assert_called_once()

@patch("main.engine.connect")
def test_database_health_failure(mock_connect):
    from sqlalchemy.exc import SQLAlchemyError

    mock_connect.side_effect = SQLAlchemyError("Database unavailable")

    response = client.get("/db-health")

    assert response.status_code == 503
    assert response.json() == {
        "detail": "Database connection failed"
    }
