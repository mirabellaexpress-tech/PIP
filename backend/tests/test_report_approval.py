
from types import SimpleNamespace

import pytest

from models import User, Investigation, ResearchReport
from auth_dependencies import get_current_user
from main import app


def create_test_report(db_session, owner_email):
    owner = User(
        email=owner_email,
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(owner)
    db_session.flush()

    investigation = Investigation(
        user_id=owner.id,
        title="Approval Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=owner.id,
        investigation_id=investigation.id,
        title="Approval Test Report",
        executive_summary="Original summary",
        key_findings="Original findings",
        research_limitations="Original limitations",
        status="draft",
    )
    db_session.add(report)
    db_session.flush()

    return owner, report


def set_test_user(user):
    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(
            id=user.id,
            role=user.role,
        )
    )


def test_researcher_cannot_finalize_report(client, db_session):
    researcher, report = create_test_report(
        db_session,
        "approval_researcher@example.com",
    )

    set_test_user(researcher)

    try:
        response = client.patch(
            f"/reports/{report.id}",
            json={"status": "final"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 403

    db_session.refresh(report)
    assert report.status == "draft"


def test_reviewer_can_finalize_another_users_report(
    client,
    db_session,
):
    owner, report = create_test_report(
        db_session,
        "approval_owner@example.com",
    )

    reviewer = User(
        email="approval_reviewer@example.com",
        hashed_password="not-a-real-password-hash",
        role="reviewer",
    )
    db_session.add(reviewer)
    db_session.flush()

    set_test_user(reviewer)

    try:
        response = client.patch(
            f"/reports/{report.id}",
            json={"status": "final"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["status"] == "final"
    assert response.json()["user_id"] == owner.id


def test_reviewer_cannot_edit_another_users_report(
    client,
    db_session,
):
    reviewer_owner, report = create_test_report(
        db_session,
        "reviewer_edit_owner@example.com",
    )

    reviewer = User(
        email="reviewer_edit_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="reviewer",
    )
    db_session.add(reviewer)
    db_session.flush()

    set_test_user(reviewer)

    try:
        response = client.patch(
            f"/reports/{report.id}",
            json={"title": "Unauthorized Change"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 403

    db_session.refresh(report)
    assert report.title == "Approval Test Report"


def test_admin_can_edit_another_users_report(
    client,
    db_session,
):
    owner, report = create_test_report(
        db_session,
        "admin_edit_owner@example.com",
    )

    admin = User(
        email="admin_edit_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="admin",
    )
    db_session.add(admin)
    db_session.flush()

    set_test_user(admin)

    try:
        response = client.patch(
            f"/reports/{report.id}",
            json={"title": "Admin Updated Report"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["title"] == "Admin Updated Report"
    assert response.json()["user_id"] == owner.id
