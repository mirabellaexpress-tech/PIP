
"""add database integrity check constraints

Revision ID: bab819e2541c
Revises: 2ee5ce477a7b
"""

from typing import Sequence, Union

from alembic import op


revision: str = "bab819e2541c"
down_revision: Union[str, Sequence[str], None] = "2ee5ce477a7b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_investigations_valid_status",
        "investigations",
        "status IN ('open', 'in_progress', 'completed', 'archived')",
    )

    op.create_check_constraint(
        "ck_research_reports_valid_status",
        "research_reports",
        "status IN ('draft', 'final')",
    )

    op.create_check_constraint(
        "ck_research_evidence_verification_status",
        "research_evidence",
        "verification_status IN ('unverified', 'verified', 'rejected')",
    )

    op.create_check_constraint(
        "ck_research_evidence_source_classification",
        "research_evidence",
        "source_classification IN "
        "('official_domain', 'reputable_domain', 'unverified', 'unknown')",
    )

    op.create_check_constraint(
        "ck_research_evidence_freshness_status",
        "research_evidence",
        "freshness_status IN ('recent', 'older', 'outdated', 'unknown')",
    )

    op.create_check_constraint(
        "ck_research_evidence_credibility_rank",
        "research_evidence",
        "credibility_rank BETWEEN 1 AND 4",
    )

    op.create_check_constraint(
        "ck_research_evidence_credibility_score",
        "research_evidence",
        "credibility_score IN (20, 40, 75, 90)",
    )

    op.create_check_constraint(
        "ck_research_evidence_original_rank",
        "research_evidence",
        "original_rank BETWEEN 1 AND 20",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_research_evidence_original_rank",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_evidence_credibility_score",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_evidence_credibility_rank",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_evidence_freshness_status",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_evidence_source_classification",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_evidence_verification_status",
        "research_evidence",
        type_="check",
    )

    op.drop_constraint(
        "ck_research_reports_valid_status",
        "research_reports",
        type_="check",
    )

    op.drop_constraint(
        "ck_investigations_valid_status",
        "investigations",
        type_="check",
    )
