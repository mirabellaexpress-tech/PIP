
from unittest.mock import patch

from main import app
from fastapi.testclient import TestClient

client = TestClient(app)


def test_me_without_token():
    response = client.get("/auth/me")

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Authentication required."
    }


@patch("auth_dependencies.decode_access_token")
def test_me_with_invalid_token(mock_decode):
    mock_decode.return_value = None

    response = client.get(
        "/auth/me",
        headers={"Authorization": "Bearer invalid-test-token"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Invalid or expired authentication token."
    }


@patch("auth.crud.get_user_by_email")
def test_login_with_unknown_email(mock_get_user):
    mock_get_user.return_value = None

    response = client.post(
        "/auth/login",
        json={
            "email": "unknown@example.com",
            "password": "ValidTestPassword123",
        },
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Incorrect email or password."
    }


@patch("auth.crud.get_user_by_email")
def test_register_duplicate_email(mock_get_user):
    mock_get_user.return_value = object()

    response = client.post(
        "/auth/register",
        json={
            "email": "existing@example.com",
            "password": "ValidTestPassword123",
        },
    )

    assert response.status_code == 409
    assert response.json() == {
        "detail": "An account with this email already exists."
    }

from datetime import datetime, timezone
from unittest.mock import MagicMock


@patch("auth.crud.get_user_by_email")
@patch("auth.crud.create_user")
def test_register_success(mock_create_user, mock_get_user):
    mock_get_user.return_value = None

    mock_user = MagicMock()
    mock_user.id = 101
    mock_user.email = "newuser@example.com"
    mock_user.role = "researcher"
    mock_user.is_active = True
    mock_user.created_at = datetime.now(timezone.utc)
    mock_user.updated_at = datetime.now(timezone.utc)

    mock_create_user.return_value = mock_user

    response = client.post(
        "/auth/register",
        json={
            "email": "NewUser@Example.com",
            "password": "ValidTestPassword123",
        },
    )

    assert response.status_code == 201
    assert response.json()["email"] == "newuser@example.com"
    assert response.json()["id"] == 101
    assert response.json()["is_active"] is True

    mock_create_user.assert_called_once()

@patch("auth.create_access_token")
@patch("auth.verify_password")
@patch("auth.crud.get_user_by_email")
def test_login_success(
    mock_get_user,
    mock_verify_password,
    mock_create_token,
):
    mock_user = MagicMock()
    mock_user.id = 101
    mock_user.hashed_password = "mock-hashed-password"
    mock_user.is_active = True

    mock_get_user.return_value = mock_user
    mock_verify_password.return_value = True
    mock_create_token.return_value = "mock-test-token"

    response = client.post(
        "/auth/login",
        json={
            "email": "newuser@example.com",
            "password": "ValidTestPassword123",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "access_token": "mock-test-token",
        "token_type": "bearer",
    }

    mock_verify_password.assert_called_once()
    mock_create_token.assert_called_once_with("101")
