from types import SimpleNamespace

from models import User, Investigation, ResearchReport
from auth_dependencies import get_current_user
from main import app


def test_create_report(client, db_session):
    user = User(
        email="report_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Integration Test Investigation",
        description="Created for automated testing",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.post(
            "/reports",
            json={
                "investigation_id": investigation.id,
                "title": "  Integration Test Report  ",
                "executive_summary": "  Test summary  ",
                "key_findings": "  Test findings  ",
                "research_limitations": "  Test limitations  ",
            },
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 201

    data = response.json()

    assert data["title"] == "Integration Test Report"
    assert data["executive_summary"] == "Test summary"
    assert data["key_findings"] == "Test findings"
    assert data["research_limitations"] == "Test limitations"
    assert data["status"] == "draft"
    assert data["user_id"] == user.id
    assert data["investigation_id"] == investigation.id


def test_list_own_reports(client, db_session):
    user = User(
        email="report_list@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="List Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="My Test Report",
        executive_summary="List test summary",
        key_findings="List test findings",
        research_limitations="List test limitations",
        status="draft",
    )
    db_session.add(report)
    db_session.flush()

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.get("/reports")
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200

    data = response.json()

    assert data["total_records"] == 1
    assert len(data["results"]) == 1
    assert data["results"][0]["title"] == "My Test Report"

def test_get_own_report(client, db_session):
    user = User(
        email="report_get@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Get Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="Report To Retrieve",
        executive_summary="Get test summary",
        key_findings="Get test findings",
        research_limitations="Get test limitations",
        status="draft",
    )
    db_session.add(report)
    db_session.flush()

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.get(f"/reports/{report.id}")
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["id"] == report.id
    assert response.json()["title"] == "Report To Retrieve"
    assert response.json()["user_id"] == user.id    

def test_update_own_report(client, db_session):
    user = User(
        email="report_update@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Update Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="Original Report Title",
        executive_summary="Original summary",
        key_findings="Original findings",
        research_limitations="Original limitations",
        status="draft",
    )
    db_session.add(report)
    db_session.flush()

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.patch(
            f"/reports/{report.id}",
            json={
                "title": "Updated Report Title",
                "executive_summary": "Updated summary",
            },
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["title"] == "Updated Report Title"
    assert response.json()["executive_summary"] == "Updated summary"
    assert response.json()["key_findings"] == "Original findings"    

def test_delete_own_report(client, db_session):
    user = User(
        email="report_delete@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Delete Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="Report To Delete",
        executive_summary="Delete test summary",
        key_findings="Delete test findings",
        research_limitations="Delete test limitations",
        status="draft",
    )
    db_session.add(report)
    db_session.flush()

    report_id = report.id

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.delete(f"/reports/{report_id}")
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["report_id"] == report_id
    assert db_session.get(ResearchReport, report_id) is None  

def test_final_report_cannot_be_updated(client, db_session):
    user = User(
        email="final_update_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Final Report Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="Final Report",
        executive_summary="Original summary",
        key_findings="Original findings",
        research_limitations="Original limitations",
        status="final",
    )
    db_session.add(report)
    db_session.flush()

    report_id = report.id

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.patch(
            f"/reports/{report_id}",
            json={"title": "Changed Final Report"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 409
    assert response.json()["detail"] == "Final reports cannot be edited"

    db_session.refresh(report)
    assert report.title == "Final Report"

def test_final_report_cannot_be_deleted(client, db_session):
    user = User(
        email="final_delete_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Final Delete Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    report = ResearchReport(
        user_id=user.id,
        investigation_id=investigation.id,
        title="Protected Final Report",
        executive_summary="Original summary",
        key_findings="Original findings",
        research_limitations="Original limitations",
        status="final",
    )
    db_session.add(report)
    db_session.flush()

    report_id = report.id

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.delete(f"/reports/{report_id}")
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 409
    assert response.json()["detail"] == "Final reports cannot be deleted"

    db_session.expire_all()
    assert db_session.get(ResearchReport, report_id) is not None 

def test_create_report_rejects_empty_title(client, db_session):
    user = User(
        email="empty_title_test@example.com",
        hashed_password="not-a-real-password-hash",
        role="researcher",
    )
    db_session.add(user)
    db_session.flush()

    investigation = Investigation(
        user_id=user.id,
        title="Empty Title Test Investigation",
        status="open",
    )
    db_session.add(investigation)
    db_session.flush()

    app.dependency_overrides[get_current_user] = (
        lambda: SimpleNamespace(id=user.id, role="researcher")
    )

    try:
        response = client.post(
            "/reports",
            json={
                "investigation_id": investigation.id,
                "title": "",
                "executive_summary": "Test summary",
                "key_findings": "Test findings",
                "research_limitations": "Test limitations",
            },
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 422       