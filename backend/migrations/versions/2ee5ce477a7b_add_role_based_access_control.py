
"""add role based access control

Revision ID: 2ee5ce477a7b
Revises: 868cc92b3f4c
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "2ee5ce477a7b"
down_revision: Union[str, Sequence[str], None] = "868cc92b3f4c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "role",
            sa.String(length=30),
            nullable=False,
            server_default="researcher",
        ),
    )

    op.create_index(
        "ix_users_role",
        "users",
        ["role"],
        unique=False,
    )

    op.create_check_constraint(
        "ck_users_valid_role",
        "users",
        "role IN ('admin', 'researcher', 'reviewer', 'auditor')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_users_valid_role",
        "users",
        type_="check",
    )

    op.drop_index(
        "ix_users_role",
        table_name="users",
    )

    op.drop_column("users", "role")
