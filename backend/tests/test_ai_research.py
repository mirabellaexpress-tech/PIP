
from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from auth_dependencies import get_current_user
from main import app
from models import (
    AIResearchAnalysisHistory,
    ResearchEvidence,
    User,
)
from ai_research_service import AIResearchAnalysis, ResearchFinding
from sqlalchemy.exc import SQLAlchemyError

def create_user(db_session, email, role="researcher"):
    user = User(
        email=email,
        hashed_password="test-hash",
        role=role,
    )
    db_session.add(user)
    db_session.flush()
    return user


def create_evidence(db_session, user_id, title="Test evidence"):
    evidence = ResearchEvidence(
        user_id=user_id,
        query="public research test",
        title=title,
        url="https://example.com/research",
        snippet="A sample research finding.",
        verification_status="unverified",
        verification_notes=None,
        verified_by=None,
        verified_at=None,
        source_classification="unknown",
        original_rank=1,
        credibility_rank=4,
        credibility_score=20,
        published_date=None,
        freshness_status="unknown",
        retrieved_at=datetime.now(timezone.utc),
    )
    db_session.add(evidence)
    db_session.flush()
    return evidence


def mock_analysis(evidence_id):
    return AIResearchAnalysis(
        executive_summary="A sample evidence-based summary.",
        key_findings=[
            ResearchFinding(
                finding="A sample finding supported by the evidence.",
                evidence_ids=[evidence_id],
                caveat="This source remains unverified.",
            )
        ],
        research_limitations=[
            "Only one source was supplied."
        ],
    )


def set_test_user(user):
    app.dependency_overrides[get_current_user] = lambda: user


def clear_test_user():
    app.dependency_overrides.pop(get_current_user, None)


def test_ai_analysis_requires_authentication(client):
    response = client.post(
        "/ai/research/analyze",
        json={"evidence_ids": [1]},
    )

    assert response.status_code == 401


def test_ai_analysis_rejects_auditor(client):
    user = type(
        "TestUser",
        (),
        {"id": 1, "role": "auditor"},
    )()

    set_test_user(user)

    try:
        response = client.post(
            "/ai/research/analyze",
            json={"evidence_ids": [1]},
        )
    finally:
        clear_test_user()

    assert response.status_code == 403


def test_researcher_can_analyze_own_evidence(client, db_session):
    user = create_user(
        db_session,
        "ai-researcher@example.com",
    )
    evidence = create_evidence(db_session, user.id)

    set_test_user(user)

    try:
        with patch(
            "ai_research.generate_research_analysis",
            return_value=mock_analysis(evidence.id),
        ):
            response = client.post(
                "/ai/research/analyze",
                json={"evidence_ids": [evidence.id]},
            )
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["analysis"]["executive_summary"] == (
        "A sample evidence-based summary."
    )
    assert data["analysis"]["key_findings"][0]["evidence_ids"] == [
        evidence.id
    ]
    assert data["sources"][0]["id"] == evidence.id
    assert data["sources"][0]["verification_status"] == "unverified"
    assert "human review" in data["notice"].lower()

    db_session.refresh(evidence)
    assert evidence.verification_status == "unverified"
    assert data["analysis_id"] > 0

    history = db_session.query(
        AIResearchAnalysisHistory
    ).filter(
        AIResearchAnalysisHistory.id == data["analysis_id"]
    ).first()

    assert history is not None
    assert history.user_id == user.id
    assert history.evidence_ids == [evidence.id]
    assert history.analysis["executive_summary"] == (
        "A sample evidence-based summary."
    )
    assert history.sources[0]["id"] == evidence.id
    assert history.model_name == "qwen2.5:7b"


def test_researcher_cannot_analyze_another_users_evidence(
    client,
    db_session,
):
    owner = create_user(
        db_session,
        "evidence-owner@example.com",
    )
    other_user = create_user(
        db_session,
        "other-researcher@example.com",
    )
    evidence = create_evidence(db_session, owner.id)

    set_test_user(other_user)

    try:
        with patch(
            "ai_research.generate_research_analysis"
        ) as mock_generate:
            response = client.post(
                "/ai/research/analyze",
                json={"evidence_ids": [evidence.id]},
            )
    finally:
        clear_test_user()

    assert response.status_code == 404
    mock_generate.assert_not_called()


def test_reviewer_can_analyze_platform_evidence(client, db_session):
    owner = create_user(
        db_session,
        "review-evidence-owner@example.com",
    )
    reviewer = create_user(
        db_session,
        "ai-reviewer@example.com",
        role="reviewer",
    )
    evidence = create_evidence(db_session, owner.id)

    set_test_user(reviewer)

    try:
        with patch(
            "ai_research.generate_research_analysis",
            return_value=mock_analysis(evidence.id),
        ):
            response = client.post(
                "/ai/research/analyze",
                json={"evidence_ids": [evidence.id]},
            )
    finally:
        clear_test_user()

    assert response.status_code == 200
    assert response.json()["sources"][0]["id"] == evidence.id



def test_ai_analysis_rejects_duplicate_evidence_ids(client):
    user = type("TestUser", (), {"id": 1, "role": "researcher"})()
    set_test_user(user)

    try:
        response = client.post(
            "/ai/research/analyze",
            json={"evidence_ids": [1, 1]},
        )
    finally:
        clear_test_user()

    assert response.status_code == 422


def test_ai_analysis_rejects_empty_evidence_list(client):
    user = type("TestUser", (), {"id": 1, "role": "researcher"})()
    set_test_user(user)

    try:
        response = client.post(
            "/ai/research/analyze",
            json={"evidence_ids": []},
        )
    finally:
        clear_test_user()

    assert response.status_code == 422


def test_ai_analysis_rejects_more_than_ten_evidence_ids(client):
    user = type("TestUser", (), {"id": 1, "role": "researcher"})()
    set_test_user(user)

    try:
        response = client.post(
            "/ai/research/analyze",
            json={"evidence_ids": list(range(1, 12))},
        )
    finally:
        clear_test_user()

    assert response.status_code == 422



def test_ai_analysis_returns_404_for_missing_evidence(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "missing-evidence-user@example.com",
    )

    set_test_user(user)

    try:
        response = client.post(
            "/ai/research/analyze",
            json={"evidence_ids": [999999]},
        )
    finally:
        clear_test_user()

    assert response.status_code == 404


def test_ai_service_failure_returns_503(client, db_session):
    user = create_user(
        db_session,
        "ai-failure-user@example.com",
    )
    evidence = create_evidence(db_session, user.id)

    set_test_user(user)

    try:
        with patch(
            "ai_research.generate_research_analysis",
            side_effect=RuntimeError("Local AI service unavailable"),
        ):
            response = client.post(
                "/ai/research/analyze",
                json={"evidence_ids": [evidence.id]},
            )
    finally:
        clear_test_user()

    assert response.status_code == 503
def test_ai_rejects_unknown_evidence_id(monkeypatch):
    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {
                "message": {
                    "content": """
                    {
                        "executive_summary": "Test summary.",
                        "key_findings": [
                            {
                                "finding": "Test finding.",
                                "evidence_ids": [12345],
                                "caveat": "Test caveat."
                            }
                        ],
                        "research_limitations": []
                    }
                    """
                }
            }

    def fake_post(*args, **kwargs):
        return FakeResponse()

    monkeypatch.setattr(
        "ai_research_service.requests.post",
        fake_post
    )

    import pytest
    from ai_research_service import generate_research_analysis

    evidence = [
        {
            "id": 999,
            "title": "Security test evidence",
            "url": "https://example.com/test",
            "snippet": "Synthetic test evidence.",
            "verification_status": "unverified",
            "source_classification": "unknown",
            "freshness_status": "unknown",
            "published_date": None
        }
    ]

    with pytest.raises(RuntimeError, match="unknown evidence ID"):
        generate_research_analysis(evidence)
def test_ai_analysis_returns_503_when_history_save_fails(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "ai-save-failure-user@example.com",
    )
    evidence = create_evidence(db_session, user.id)
    set_test_user(user)

    try:
        with patch(
            "ai_research.generate_research_analysis",
            return_value=mock_analysis(evidence.id),
        ), patch.object(
            db_session,
            "commit",
            side_effect=SQLAlchemyError("Synthetic database failure"),
        ):
            response = client.post(
                "/ai/research/analyze",
                json={"evidence_ids": [evidence.id]},
            )
    finally:
        clear_test_user()

    assert response.status_code == 503
    assert response.json()["detail"] == (
        "The research analysis could not be saved."
    )

    db_session.rollback()

    assert db_session.query(
        AIResearchAnalysisHistory
    ).filter_by(
        user_id=user.id
    ).count() == 0     
def test_researcher_can_view_own_ai_analysis_history(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "history-owner@example.com",
    )

    history = AIResearchAnalysisHistory(
        user_id=user.id,
        evidence_ids=[101],
        analysis=mock_analysis(101).model_dump(mode="json"),
        sources=[
            {
                "id": 101,
                "title": "Test evidence",
                "url": "https://example.com/test",
                "verification_status": "unverified",
                "source_classification": "unknown",
                "freshness_status": "unknown",
            }
        ],
        notice="Human review required.",
        model_name="qwen2.5:7b",
    )

    db_session.add(history)
    db_session.flush()

    set_test_user(user)

    try:
        response = client.get("/ai/research/history")
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["analysis_id"] == history.id
    assert data["items"][0]["evidence_ids"] == [101]
    assert data["items"][0]["model_name"] == "qwen2.5:7b"
def test_researcher_cannot_view_another_users_ai_history(
    client,
    db_session,
):
    owner = create_user(
        db_session,
        "history-private-owner@example.com",
    )

    other_user = create_user(
        db_session,
        "history-private-other@example.com",
    )

    history = AIResearchAnalysisHistory(
        user_id=owner.id,
        evidence_ids=[102],
        analysis=mock_analysis(102).model_dump(mode="json"),
        sources=[
            {
                "id": 102,
                "title": "Private evidence",
                "url": "https://example.com/private",
                "verification_status": "unverified",
                "source_classification": "unknown",
                "freshness_status": "unknown",
            }
        ],
        notice="Human review required.",
        model_name="qwen2.5:7b",
    )

    db_session.add(history)
    db_session.flush()

    set_test_user(other_user)

    try:
        response = client.get("/ai/research/history")
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 0
    assert data["items"] == []    
def test_researcher_can_view_own_ai_analysis_detail(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "history-detail-user@example.com",
    )

    evidence_id = 103
    analysis = mock_analysis(evidence_id)

    history = AIResearchAnalysisHistory(
        user_id=user.id,
        evidence_ids=[evidence_id],
        analysis=analysis.model_dump(mode="json"),
        sources=[
            {
                "id": evidence_id,
                "title": "Detailed test evidence",
                "url": "https://example.com/detail",
                "verification_status": "unverified",
                "source_classification": "unknown",
                "freshness_status": "unknown",
            }
        ],
        notice="Human review required.",
        model_name="qwen2.5:7b",
    )

    db_session.add(history)
    db_session.flush()

    set_test_user(user)

    try:
        response = client.get(
            f"/ai/research/history/{history.id}"
        )
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["analysis_id"] == history.id
    assert data["evidence_ids"] == [evidence_id]
    assert data["analysis"]["executive_summary"] == (
        "A sample evidence-based summary."
    )
    assert data["sources"][0]["id"] == evidence_id
    assert data["sources"][0]["title"] == (
        "Detailed test evidence"
    )
    assert data["model_name"] == "qwen2.5:7b"
    assert data["notice"] == "Human review required."
    assert data["created_at"] is not None
def test_researcher_cannot_view_another_users_ai_analysis_detail(
    client,
    db_session,
):
    owner = create_user(
        db_session,
        "detail-private-owner@example.com",
    )

    other_user = create_user(
        db_session,
        "detail-private-other@example.com",
    )

    history = AIResearchAnalysisHistory(
        user_id=owner.id,
        evidence_ids=[104],
        analysis=mock_analysis(104).model_dump(mode="json"),
        sources=[
            {
                "id": 104,
                "title": "Private evidence",
                "url": "https://example.com/private",
                "verification_status": "unverified",
                "source_classification": "unknown",
                "freshness_status": "unknown",
            }
        ],
        notice="Human review required.",
        model_name="qwen2.5:7b",
    )

    db_session.add(history)
    db_session.flush()

    set_test_user(other_user)

    try:
        response = client.get(
            f"/ai/research/history/{history.id}"
        )
    finally:
        clear_test_user()

    assert response.status_code == 404
def test_reviewer_can_view_platform_ai_analysis_history(
    client,
    db_session,
):
    owner = create_user(
        db_session,
        "review-history-owner@example.com",
    )

    reviewer = create_user(
        db_session,
        "review-history-user@example.com",
        role="reviewer",
    )

    history = AIResearchAnalysisHistory(
        user_id=owner.id,
        evidence_ids=[105],
        analysis=mock_analysis(105).model_dump(mode="json"),
        sources=[
            {
                "id": 105,
                "title": "Platform evidence",
                "url": "https://example.com/platform",
                "verification_status": "unverified",
                "source_classification": "unknown",
                "freshness_status": "unknown",
            }
        ],
        notice="Human review required.",
        model_name="qwen2.5:7b",
    )

    db_session.add(history)
    db_session.flush()

    set_test_user(reviewer)

    try:
        response = client.get("/ai/research/history")
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["analysis_id"] == history.id
def test_auditor_cannot_access_ai_research_history(
    client,
    db_session,
):
    auditor = create_user(
        db_session,
        "history-auditor@example.com",
        role="auditor",
    )

    set_test_user(auditor)

    try:
        response = client.get("/ai/research/history")
    finally:
        clear_test_user()

    assert response.status_code == 403
def test_ai_research_history_pagination(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "history-pagination@example.com",
    )

    history_records = []

    for evidence_id in [201, 202, 203]:
        record = AIResearchAnalysisHistory(
            user_id=user.id,
            evidence_ids=[evidence_id],
            analysis=mock_analysis(
                evidence_id
            ).model_dump(mode="json"),
            sources=[
                {
                    "id": evidence_id,
                    "title": f"Evidence {evidence_id}",
                    "url": f"https://example.com/{evidence_id}",
                    "verification_status": "unverified",
                    "source_classification": "unknown",
                    "freshness_status": "unknown",
                }
            ],
            notice="Human review required.",
            model_name="qwen2.5:7b",
        )

        db_session.add(record)
        history_records.append(record)

    db_session.flush()

    set_test_user(user)

    try:
        response = client.get(
            "/ai/research/history?limit=2&offset=1"
        )
    finally:
        clear_test_user()

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 3
    assert data["limit"] == 2
    assert data["offset"] == 1
    assert len(data["items"]) == 2
def test_ai_research_history_rejects_invalid_pagination(
    client,
    db_session,
):
    user = create_user(
        db_session,
        "history-invalid-pagination@example.com",
    )

    set_test_user(user)

    try:
        zero_limit = client.get(
            "/ai/research/history?limit=0"
        )

        excessive_limit = client.get(
            "/ai/research/history?limit=51"
        )

        negative_offset = client.get(
            "/ai/research/history?offset=-1"
        )
    finally:
        clear_test_user()

    assert zero_limit.status_code == 422
    assert excessive_limit.status_code == 422
    assert negative_offset.status_code == 422
    
