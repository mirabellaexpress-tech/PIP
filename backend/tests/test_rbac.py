
import pytest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from rbac import require_roles
from main import app
from auth_dependencies import get_current_user
from dependencies import get_db


client = TestClient(app)


def test_admin_role_is_allowed():
    checker = require_roles("admin")
    user = SimpleNamespace(role="admin")

    result = checker(user)

    assert result is user


def test_researcher_role_is_allowed():
    checker = require_roles("researcher", "reviewer", "admin")
    user = SimpleNamespace(role="researcher")

    result = checker(user)

    assert result is user


def test_auditor_is_forbidden_from_restricted_action():
    checker = require_roles("researcher", "reviewer", "admin")
    user = SimpleNamespace(role="auditor")

    with pytest.raises(HTTPException) as exc_info:
        checker(user)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == (
        "You do not have permission to perform this action."
    )


def test_empty_allowed_roles_are_rejected():
    with pytest.raises(ValueError):
        require_roles()


def test_invalid_role_configuration_is_rejected():
    with pytest.raises(ValueError):
        require_roles("superuser")


def test_search_endpoint_denies_auditor():
    user = SimpleNamespace(id=99, role="auditor")

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: None

    try:
        response = client.post(
            "/search/web",
            json={"query": "test search"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_search_endpoint_allows_researcher():
    user = SimpleNamespace(id=101, role="researcher")

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: None

    try:
        with patch("search.search_public_web", return_value=[]):
            response = client.post(
                "/search/web",
                json={"query": "test search"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["query"] == "test search"
    assert response.json()["total_results"] == 0


def test_auditor_cannot_create_report():
    user = SimpleNamespace(id=99, role="auditor")

    app.dependency_overrides[get_current_user] = lambda: user

    try:
        response = client.post(
            "/reports",
            json={
                "investigation_id": 1,
                "title": "Test Report",
                "executive_summary": "Test summary",
            },
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_auditor_cannot_update_report():
    user = SimpleNamespace(id=99, role="auditor")

    app.dependency_overrides[get_current_user] = lambda: user

    try:
        response = client.patch(
            "/reports/1",
            json={"title": "Updated Report"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403


def test_auditor_cannot_delete_report():
    user = SimpleNamespace(id=99, role="auditor")

    app.dependency_overrides[get_current_user] = lambda: user

    try:
        response = client.delete("/reports/1")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
