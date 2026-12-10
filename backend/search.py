
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from search_service import search_public_web
from source_verification import classify_source
from rbac import require_roles
from dependencies import get_db
from models import ResearchEvidence


router = APIRouter(
    prefix="/search",
    tags=["Public Search"],
)


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=200)
    max_results: int = Field(default=10, ge=1, le=20)


class SearchResult(BaseModel):
    title: str
    url: str
    snippet: str
    verification_status: str
    source_classification: str
    original_rank: int
    credibility_rank: int
    credibility_score: int
    published_date: str | None = None
    freshness_status: str
    retrieved_at: str


class SearchResponse(BaseModel):
    query: str
    total_results: int
    results: list[SearchResult]


def get_credibility_rank(classification: str) -> int:
    ranking = {
        "official_domain": 1,
        "reputable_domain": 2,
        "unverified": 3,
        "unknown": 4,
    }

    return ranking.get(classification, 4)


def get_credibility_score(classification: str) -> int:
    scores = {
        "official_domain": 90,
        "reputable_domain": 75,
        "unverified": 40,
        "unknown": 20,
    }

    return scores.get(classification, 20)


@router.post(
    "/web",
    response_model=SearchResponse,
)
def public_web_search(
    request: SearchRequest,
    current_user=Depends(
        require_roles("researcher", "reviewer", "admin")
    ),
    db: Session = Depends(get_db),
):
    try:
        results = search_public_web(
            query=request.query,
            max_results=request.max_results,
        )

        # Record the retrieval time in UTC.
        retrieved_at = datetime.now(timezone.utc)

        # Classify and score every source.
        for index, result in enumerate(results, start=1):
            classification = classify_source(result["url"])

            result["source_classification"] = classification
            result["original_rank"] = index

            result["credibility_rank"] = get_credibility_rank(
                classification
            )

            result["credibility_score"] = get_credibility_score(
                classification
            )

            result["retrieved_at"] = retrieved_at.isoformat()

        # Sort results by preliminary credibility priority.
        sorted_results = sorted(
            results,
            key=lambda item: (
                item["credibility_rank"],
                item["original_rank"],
            ),
        )

        # Prepare permanent evidence records.
        evidence_records = []

        for result in sorted_results:
            evidence = ResearchEvidence(
                user_id=current_user.id,
                query=request.query,
                title=result["title"],
                url=result["url"],
                snippet=result["snippet"],
                verification_status=result["verification_status"],
                source_classification=result["source_classification"],
                original_rank=result["original_rank"],
                credibility_rank=result["credibility_rank"],
                credibility_score=result["credibility_score"],
                published_date=result["published_date"],
                freshness_status=result["freshness_status"],
                retrieved_at=retrieved_at,
            )

            evidence_records.append(evidence)

        # Save all evidence records in one transaction.
        if evidence_records:
            db.add_all(evidence_records)
            db.commit()

        return SearchResponse(
            query=request.query,
            total_results=len(sorted_results),
            results=sorted_results,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Search evidence could not be saved to the database.",
        )

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Public web search is temporarily unavailable.",
        )
