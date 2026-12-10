
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from main import app
from auth_dependencies import get_current_user
from dependencies import get_db


class FakeQuery:
    def __init__(self):
        self.filters = []

    def filter(self, *criteria):
        self.filters.extend(criteria)
        return self

    def first(self):
        return None


class FakeDatabase:
    def __init__(self):
        self.fake_query = FakeQuery()

    def query(self, model):
        return self.fake_query


@pytest.mark.parametrize(
    ("method", "url", "payload"),
    [
        ("get", "/reports/500", None),
        ("patch", "/reports/500", {"title": "Changed report"}),
        ("delete", "/reports/500", None),
    ],
)
def test_user_cannot_access_another_users_report(
    method,
    url,
    payload,
):
    user = SimpleNamespace(id=101, role="researcher")
    fake_db = FakeDatabase()

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: fake_db

    client = TestClient(app)

    try:
        response = client.request(
            method,
            url,
            json=payload,
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404

    filtered_columns = {
        criterion.left.key
        for criterion in fake_db.fake_query.filters
    }

    assert "id" in filtered_columns
    assert "user_id" in filtered_columns
