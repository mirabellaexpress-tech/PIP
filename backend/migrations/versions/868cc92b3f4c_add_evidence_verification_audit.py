
"""add evidence verification audit

Revision ID: 868cc92b3f4c
Revises: 787a588eda5a
Create Date: 2026-12-08 17:08:02.662283
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "868cc92b3f4c"
down_revision: Union[str, Sequence[str], None] = "787a588eda5a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Store the latest review information on each evidence record.
    op.add_column(
        "research_evidence",
        sa.Column("verification_notes", sa.Text(), nullable=True),
    )

    op.add_column(
        "research_evidence",
        sa.Column("verified_by", sa.Integer(), nullable=True),
    )

    op.add_column(
        "research_evidence",
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_foreign_key(
        "fk_research_evidence_verified_by_users",
        "research_evidence",
        "users",
        ["verified_by"],
        ["id"],
        ondelete="SET NULL",
    )

    # Keep a separate historical record of every review.
    op.create_table(
        "evidence_verification_audits",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column(
            "evidence_id",
            sa.Integer(),
            sa.ForeignKey("research_evidence.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "reviewed_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("previous_status", sa.String(length=50), nullable=False),
        sa.Column("new_status", sa.String(length=50), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "reviewed_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    op.create_index(
        "ix_evidence_verification_audits_evidence_id",
        "evidence_verification_audits",
        ["evidence_id"],
    )

    op.create_index(
        "ix_evidence_verification_audits_reviewed_by",
        "evidence_verification_audits",
        ["reviewed_by"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_evidence_verification_audits_reviewed_by",
        table_name="evidence_verification_audits",
    )

    op.drop_index(
        "ix_evidence_verification_audits_evidence_id",
        table_name="evidence_verification_audits",
    )

    op.drop_table("evidence_verification_audits")

    op.drop_constraint(
        "fk_research_evidence_verified_by_users",
        "research_evidence",
        type_="foreignkey",
    )

    op.drop_column("research_evidence", "verified_at")
    op.drop_column("research_evidence", "verified_by")
    op.drop_column("research_evidence", "verification_notes")
