
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    String,
    Text,
    Integer,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from database import Base
from sqlalchemy.dialects.postgresql import JSONB

class User(Base):
    __tablename__ = "users"

    __table_args__ = (
        CheckConstraint(
            "role IN ('admin', 'researcher', 'reviewer', 'auditor')",
            name="ck_users_valid_role",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    role: Mapped[str] = mapped_column(
        String(30),
        default="researcher",
        server_default="researcher",
        nullable=False,
        index=True,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )

    hashed_password: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class ResearchEvidence(Base):
    __tablename__ = "research_evidence"

    __table_args__ = (
        CheckConstraint(
            "verification_status IN ('unverified', 'verified', 'rejected')",
            name="ck_research_evidence_verification_status",
        ),
        CheckConstraint(
            "source_classification IN "
            "('official_domain', 'reputable_domain', 'unverified', 'unknown')",
            name="ck_research_evidence_source_classification",
        ),
        CheckConstraint(
            "freshness_status IN ('recent', 'older', 'outdated', 'unknown')",
            name="ck_research_evidence_freshness_status",
        ),
        CheckConstraint(
            "credibility_rank BETWEEN 1 AND 4",
            name="ck_research_evidence_credibility_rank",
        ),
        CheckConstraint(
            "credibility_score IN (20, 40, 75, 90)",
            name="ck_research_evidence_credibility_score",
        ),
        CheckConstraint(
            "original_rank BETWEEN 1 AND 20",
            name="ck_research_evidence_original_rank",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
        nullable=False,
    )

    query: Mapped[str] = mapped_column(String(200), nullable=False)

    title: Mapped[str] = mapped_column(String(500), nullable=False)

    url: Mapped[str] = mapped_column(String(2000), nullable=False)

    snippet: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    verification_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    verification_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    verified_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    source_classification: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    original_rank: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    credibility_rank: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    credibility_score: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    published_date: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    freshness_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    retrieved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class EvidenceVerificationAudit(Base):
    __tablename__ = "evidence_verification_audits"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    evidence_id: Mapped[int] = mapped_column(
        ForeignKey("research_evidence.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    reviewed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    previous_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    new_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    notes: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    reviewed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class Investigation(Base):
    __tablename__ = "investigations"

    __table_args__ = (
        CheckConstraint(
            "status IN ('open', 'in_progress', 'completed', 'archived')",
            name="ck_investigations_valid_status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
        nullable=False,
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default="open",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class InvestigationEvidence(Base):
    __tablename__ = "investigation_evidence"

    __table_args__ = (
        UniqueConstraint(
            "investigation_id",
            "evidence_id",
            name="uq_investigation_evidence",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    investigation_id: Mapped[int] = mapped_column(
        ForeignKey("investigations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    evidence_id: Mapped[int] = mapped_column(
        ForeignKey("research_evidence.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class ResearchReport(Base):
    __tablename__ = "research_reports"

    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'final')",
            name="ck_research_reports_valid_status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
        nullable=False,
    )

    investigation_id: Mapped[int] = mapped_column(
        ForeignKey("investigations.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    title: Mapped[str] = mapped_column(
        String(300),
        nullable=False,
    )

    executive_summary: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    key_findings: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    research_limitations: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default="draft",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
class AIResearchAnalysisHistory(Base):
    __tablename__ = "ai_research_analyses"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    evidence_ids: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
    )

    analysis: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
    )

    sources: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
    )

    notice: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    model_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="qwen2.5:7b",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )