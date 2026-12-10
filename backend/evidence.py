
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from auth_dependencies import get_current_user
from dependencies import get_db
from rbac import require_roles
from models import ResearchEvidence, EvidenceVerificationAudit
from schemas import (
    EvidenceVerificationRequest,
    EvidenceVerificationResponse,
    EvidenceVerificationAuditResponse,
)


router = APIRouter(
    prefix="/evidence",
    tags=["Research Evidence"],
)



def get_user_evidence(
    evidence_id: int,
    current_user,
    db: Session,
):
    query = db.query(ResearchEvidence).filter(
        ResearchEvidence.id == evidence_id
    )

    # Researchers can access only their own evidence.
    # Reviewers, admins and auditors can access evidence
    # across the platform, subject to endpoint role permissions.
    if current_user.role == "researcher":
        query = query.filter(
            ResearchEvidence.user_id == current_user.id
        )

    evidence = query.first()

    if evidence is None:
        raise HTTPException(
            status_code=404,
            detail="Evidence not found.",
        )

    return evidence



@router.get("/history")
def get_evidence_history(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    search: str | None = Query(default=None, max_length=200),
    verification_status: str | None = Query(default=None, max_length=50),
    source_classification: str | None = Query(default=None, max_length=50),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ResearchEvidence).filter(
        ResearchEvidence.user_id == current_user.id
    )

    if search and search.strip():
        search_term = f"%{search.strip()}%"

        query = query.filter(
            ResearchEvidence.title.ilike(search_term)
            | ResearchEvidence.query.ilike(search_term)
            | ResearchEvidence.snippet.ilike(search_term)
        )

    if verification_status:
        query = query.filter(
            ResearchEvidence.verification_status == verification_status
        )

    if source_classification:
        query = query.filter(
            ResearchEvidence.source_classification == source_classification
        )

    total_records = query.count()

    records = (
        query
        .order_by(ResearchEvidence.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return {
        "total_records": total_records,
        "limit": limit,
        "offset": offset,
        "results": [
            {
                "id": record.id,
                "query": record.query,
                "title": record.title,
                "url": record.url,
                "snippet": record.snippet,
                "verification_status": record.verification_status,
                "verification_notes": record.verification_notes,
                "verified_by": record.verified_by,
                "verified_at": (
                    record.verified_at.isoformat()
                    if record.verified_at
                    else None
                ),
                "source_classification": record.source_classification,
                "original_rank": record.original_rank,
                "credibility_rank": record.credibility_rank,
                "credibility_score": record.credibility_score,
                "published_date": record.published_date,
                "freshness_status": record.freshness_status,
                "retrieved_at": record.retrieved_at.isoformat(),
            }
            for record in records
        ],
    }


@router.patch(
    "/{evidence_id}/verification",
    response_model=EvidenceVerificationResponse,
)
def update_evidence_verification(
    evidence_id: int,
    request: EvidenceVerificationRequest,
    current_user=Depends(require_roles("reviewer", "admin")),
    db: Session = Depends(get_db),
):
    evidence = get_user_evidence(
        evidence_id,
        current_user,
        db,
    )

    notes = request.notes.strip()

    if request.status in ("verified", "rejected") and not notes:
        raise HTTPException(
            status_code=400,
            detail="Reviewer notes are required for verified or rejected evidence.",
        )

    previous_status = evidence.verification_status
    reviewed_at = datetime.now(timezone.utc)

    audit_record = EvidenceVerificationAudit(
        evidence_id=evidence.id,
        reviewed_by=current_user.id,
        previous_status=previous_status,
        new_status=request.status,
        notes=notes,
        reviewed_at=reviewed_at,
    )

    evidence.verification_status = request.status
    evidence.verification_notes = notes
    evidence.verified_by = current_user.id
    evidence.verified_at = reviewed_at

    try:
        db.add(audit_record)
        db.commit()
        db.refresh(evidence)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not save the evidence verification review.",
        )

    return evidence


@router.get(
    "/{evidence_id}/verification-history",
    response_model=list[EvidenceVerificationAuditResponse],
)
def get_evidence_verification_history(
    evidence_id: int,
    current_user=Depends(
        require_roles("reviewer", "admin", "auditor")
    ),
    db: Session = Depends(get_db),
):
    evidence = get_user_evidence(
        evidence_id,
        current_user,
        db,
    )

    history = (
        db.query(EvidenceVerificationAudit)
        .filter(
            EvidenceVerificationAudit.evidence_id == evidence.id
        )
        .order_by(EvidenceVerificationAudit.reviewed_at.desc())
        .all()
    )

    return history
