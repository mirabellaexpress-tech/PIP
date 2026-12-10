
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from auth_dependencies import get_current_user
from dependencies import get_db
from rbac import require_roles
from models import Investigation, InvestigationEvidence, ResearchEvidence
from schemas import (
    InvestigationCreate,
    InvestigationUpdate,
    InvestigationResponse,
    EvidenceLinkRequest,
)


router = APIRouter(
    prefix="/investigations",
    tags=["Investigation Management"],
)


# Only the owner can access their investigation.
def get_owned_investigation(
    investigation_id: int,
    user_id: int,
    db: Session,
):
    investigation = (
        db.query(Investigation)
        .filter(
            Investigation.id == investigation_id,
            Investigation.user_id == user_id,
        )
        .first()
    )

    if investigation is None:
        raise HTTPException(
            status_code=404,
            detail="Investigation not found",
        )

    return investigation


# Create investigation: researcher, reviewer, admin only.
@router.post(
    "",
    response_model=InvestigationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_investigation(
    payload: InvestigationCreate,
    current_user=Depends(require_roles("researcher", "reviewer", "admin")),
    db: Session = Depends(get_db),
):
    title = payload.title.strip()

    if not title:
        raise HTTPException(
            status_code=422,
            detail="Investigation title cannot be empty",
        )

    description = (
        payload.description.strip()
        if payload.description
        else ""
    )

    investigation = Investigation(
        user_id=current_user.id,
        title=title,
        description=description,
        status="open",
    )

    db.add(investigation)
    db.commit()
    db.refresh(investigation)

    return investigation


# All authenticated roles can list their own investigations.
@router.get("")
def list_investigations(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Investigation).filter(
        Investigation.user_id == current_user.id
    )

    total_records = query.count()

    records = (
        query.order_by(Investigation.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return {
        "total_records": total_records,
        "limit": limit,
        "offset": offset,
        "results": records,
    }


# All authenticated roles can view their own investigation.
@router.get(
    "/{investigation_id}",
    response_model=InvestigationResponse,
)
def get_investigation(
    investigation_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )


# Update investigation: researcher, reviewer, admin only.
@router.patch(
    "/{investigation_id}",
    response_model=InvestigationResponse,
)
def update_investigation(
    investigation_id: int,
    payload: InvestigationUpdate,
    current_user=Depends(require_roles("researcher", "reviewer", "admin")),
    db: Session = Depends(get_db),
):
    investigation = get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No update fields provided",
        )

    if "title" in updates:
        if updates["title"] is None or not updates["title"].strip():
            raise HTTPException(
                status_code=422,
                detail="Investigation title cannot be empty",
            )
        updates["title"] = updates["title"].strip()

    if "description" in updates:
        if updates["description"] is None:
            updates["description"] = ""
        else:
            updates["description"] = updates["description"].strip()

    for field, value in updates.items():
        setattr(investigation, field, value)

    db.commit()
    db.refresh(investigation)

    return investigation


# Archive investigation: researcher, reviewer, admin only.
@router.delete("/{investigation_id}")
def archive_investigation(
    investigation_id: int,
    current_user=Depends(require_roles("researcher", "reviewer", "admin")),
    db: Session = Depends(get_db),
):
    investigation = get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )

    investigation.status = "archived"

    db.commit()

    return {
        "message": "Investigation archived successfully",
        "investigation_id": investigation.id,
    }


# Link evidence: researcher, reviewer, admin only.
@router.post("/{investigation_id}/evidence")
def link_evidence(
    investigation_id: int,
    payload: EvidenceLinkRequest,
    current_user=Depends(require_roles("researcher", "reviewer", "admin")),
    db: Session = Depends(get_db),
):
    investigation = get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )

    evidence = (
        db.query(ResearchEvidence)
        .filter(
            ResearchEvidence.id == payload.evidence_id,
            ResearchEvidence.user_id == current_user.id,
        )
        .first()
    )

    if evidence is None:
        raise HTTPException(
            status_code=404,
            detail="Evidence not found",
        )

    existing_link = (
        db.query(InvestigationEvidence)
        .filter(
            InvestigationEvidence.investigation_id == investigation.id,
            InvestigationEvidence.evidence_id == evidence.id,
        )
        .first()
    )

    if existing_link:
        raise HTTPException(
            status_code=409,
            detail="Evidence is already linked to this investigation",
        )

    link = InvestigationEvidence(
        investigation_id=investigation.id,
        evidence_id=evidence.id,
    )

    db.add(link)
    db.commit()

    return {
        "message": "Evidence linked successfully",
        "investigation_id": investigation.id,
        "evidence_id": evidence.id,
    }


# All authenticated roles can view linked evidence.
@router.get("/{investigation_id}/evidence")
def get_investigation_evidence(
    investigation_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    investigation = get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )

    records = (
        db.query(ResearchEvidence)
        .join(
            InvestigationEvidence,
            InvestigationEvidence.evidence_id == ResearchEvidence.id,
        )
        .filter(
            InvestigationEvidence.investigation_id == investigation.id,
            ResearchEvidence.user_id == current_user.id,
        )
        .order_by(ResearchEvidence.id.desc())
        .all()
    )

    return {
        "investigation_id": investigation.id,
        "total_records": len(records),
        "results": records,
    }


# Unlink evidence: researcher, reviewer, admin only.
@router.delete("/{investigation_id}/evidence/{evidence_id}")
def unlink_evidence(
    investigation_id: int,
    evidence_id: int,
    current_user=Depends(require_roles("researcher", "reviewer", "admin")),
    db: Session = Depends(get_db),
):
    investigation = get_owned_investigation(
        investigation_id,
        current_user.id,
        db,
    )

    link = (
        db.query(InvestigationEvidence)
        .filter(
            InvestigationEvidence.investigation_id == investigation.id,
            InvestigationEvidence.evidence_id == evidence_id,
        )
        .first()
    )

    if link is None:
        raise HTTPException(
            status_code=404,
            detail="Evidence link not found",
        )

    db.delete(link)
    db.commit()

    return {
        "message": "Evidence unlinked successfully",
        "investigation_id": investigation.id,
        "evidence_id": evidence_id,
    }
