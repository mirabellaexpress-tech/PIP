from datetime import datetime

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status,
)
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ai_research_service import (
    AIResearchAnalysis,
    OLLAMA_MODEL,
    generate_research_analysis,
)
from dependencies import get_db
from models import (
    AIResearchAnalysisHistory,
    ResearchEvidence,
)
from rbac import require_roles


router = APIRouter(
    prefix="/ai/research",
    tags=["AI Research Assistant"],
)


# --------------------------------------------------
# REQUEST AND RESPONSE SCHEMAS
# --------------------------------------------------


class AIResearchRequest(BaseModel):
    evidence_ids: list[int] = Field(
        min_length=1,
        max_length=10,
    )

    @field_validator("evidence_ids")
    @classmethod
    def validate_unique_ids(cls, value):
        if len(value) != len(set(value)):
            raise ValueError(
                "Duplicate evidence IDs are not allowed."
            )

        if any(item <= 0 for item in value):
            raise ValueError(
                "Evidence IDs must be positive integers."
            )

        return value


class EvidenceSourceReference(BaseModel):
    id: int
    title: str
    url: str
    verification_status: str
    source_classification: str
    freshness_status: str


class AIResearchResponse(BaseModel):
    analysis_id: int
    analysis: AIResearchAnalysis
    sources: list[EvidenceSourceReference]
    notice: str


class AIResearchHistoryItem(BaseModel):
    analysis_id: int
    evidence_ids: list[int]
    model_name: str
    created_at: datetime


class AIResearchHistoryListResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[AIResearchHistoryItem]


class AIResearchHistoryDetailResponse(BaseModel):
    analysis_id: int
    evidence_ids: list[int]
    analysis: AIResearchAnalysis
    sources: list[EvidenceSourceReference]
    notice: str
    model_name: str
    created_at: datetime


# --------------------------------------------------
# ACCESS CONTROL HELPER
# --------------------------------------------------


def get_history_query(db: Session, current_user):
    """
    Researchers can access only their own history.
    Reviewers and admins can access platform history.
    """

    query = db.query(AIResearchAnalysisHistory)

    if current_user.role == "researcher":
        query = query.filter(
            AIResearchAnalysisHistory.user_id == current_user.id
        )

    return query


# --------------------------------------------------
# ANALYZE EVIDENCE AND AUTOMATICALLY SAVE HISTORY
# --------------------------------------------------


@router.post(
    "/analyze",
    response_model=AIResearchResponse,
)
def analyze_research_evidence(
    request: AIResearchRequest,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    try:
        query = db.query(ResearchEvidence).filter(
            ResearchEvidence.id.in_(request.evidence_ids)
        )

        if current_user.role == "researcher":
            query = query.filter(
                ResearchEvidence.user_id == current_user.id
            )

        records = query.all()

        records_by_id = {
            record.id: record
            for record in records
        }

        if len(records_by_id) != len(request.evidence_ids):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "One or more evidence records were not found "
                    "or are not accessible."
                ),
            )

        ordered_records = [
            records_by_id[evidence_id]
            for evidence_id in request.evidence_ids
        ]

        evidence_items = [
            {
                "id": record.id,
                "title": record.title[:500],
                "url": record.url[:2000],
                "snippet": record.snippet[:2000],
                "verification_status": record.verification_status,
                "source_classification": record.source_classification,
                "freshness_status": record.freshness_status,
                "published_date": record.published_date,
            }
            for record in ordered_records
        ]

        analysis = generate_research_analysis(evidence_items)

        source_references = [
            EvidenceSourceReference(
                id=record.id,
                title=record.title,
                url=record.url,
                verification_status=record.verification_status,
                source_classification=record.source_classification,
                freshness_status=record.freshness_status,
            )
            for record in ordered_records
        ]

        notice = (
            "AI-generated research assistance only. "
            "Findings require human review. "
            "No evidence verification status was changed."
        )

        history_record = AIResearchAnalysisHistory(
            user_id=current_user.id,
            evidence_ids=request.evidence_ids,
            analysis=analysis.model_dump(mode="json"),
            sources=[
                source.model_dump(mode="json")
                for source in source_references
            ],
            notice=notice,
            model_name=OLLAMA_MODEL,
        )

        db.add(history_record)
        db.commit()
        db.refresh(history_record)

        return AIResearchResponse(
            analysis_id=history_record.id,
            analysis=analysis,
            sources=source_references,
            notice=notice,
        )

    except HTTPException:
        raise

    except RuntimeError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "The local AI service could not complete "
                "the analysis."
            ),
        )

    except (SQLAlchemyError, ValueError):
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The research analysis could not be saved.",
        )


# --------------------------------------------------
# LIST SAVED AI ANALYSIS HISTORY
# --------------------------------------------------


@router.get(
    "/history",
    response_model=AIResearchHistoryListResponse,
)
def get_ai_research_history(
    limit: int = Query(
        default=20,
        ge=1,
        le=50,
    ),
    offset: int = Query(
        default=0,
        ge=0,
    ),
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    try:
        query = get_history_query(db, current_user)

        total = query.count()

        records = (
            query
            .order_by(
                AIResearchAnalysisHistory.created_at.desc(),
                AIResearchAnalysisHistory.id.desc(),
            )
            .offset(offset)
            .limit(limit)
            .all()
        )

        items = [
            AIResearchHistoryItem(
                analysis_id=record.id,
                evidence_ids=record.evidence_ids,
                model_name=record.model_name,
                created_at=record.created_at,
            )
            for record in records
        ]

        return AIResearchHistoryListResponse(
            total=total,
            limit=limit,
            offset=offset,
            items=items,
        )

    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI research history could not be retrieved.",
        )


# --------------------------------------------------
# GET ONE SAVED AI ANALYSIS
# --------------------------------------------------


@router.get(
    "/history/{analysis_id}",
    response_model=AIResearchHistoryDetailResponse,
)
def get_ai_research_history_detail(
    analysis_id: int,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    try:
        query = get_history_query(db, current_user)

        record = query.filter(
            AIResearchAnalysisHistory.id == analysis_id
        ).first()

        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="AI research analysis history was not found.",
            )

        return AIResearchHistoryDetailResponse(
            analysis_id=record.id,
            evidence_ids=record.evidence_ids,
            analysis=AIResearchAnalysis.model_validate(
                record.analysis
            ),
            sources=[
                EvidenceSourceReference.model_validate(source)
                for source in record.sources
            ],
            notice=record.notice,
            model_name=record.model_name,
            created_at=record.created_at,
        )

    except HTTPException:
        raise

    except (SQLAlchemyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI research analysis could not be retrieved.",
        )