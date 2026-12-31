
"""support additional IT access requests

Revision ID: cb6187585805
Revises: 9fefa91eda02
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "cb6187585805"
down_revision: Union[str, Sequence[str], None] = "9fefa91eda02"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add the new column temporarily as nullable.
    op.add_column(
        "it_access_requests",
        sa.Column(
            "request_type",
            sa.Enum(
                "ONBOARDING",
                "ADDITIONAL_ACCESS",
                name="itaccessrequesttype",
                native_enum=False,
                length=30,
            ),
            nullable=True,
        ),
    )

    # 2. Existing requests were created for onboarding.
    op.execute(
        sa.text(
            """
            UPDATE it_access_requests
            SET request_type = 'ONBOARDING'
            WHERE request_type IS NULL
            """
        )
    )

    # 3. Make the column mandatory after backfilling.
    op.alter_column(
        "it_access_requests",
        "request_type",
        existing_type=sa.Enum(
            "ONBOARDING",
            "ADDITIONAL_ACCESS",
            name="itaccessrequesttype",
            native_enum=False,
            length=30,
        ),
        nullable=False,
    )

    # 4. Make onboarding_id optional for additional requests.
    op.alter_column(
        "it_access_requests",
        "onboarding_id",
        existing_type=sa.INTEGER(),
        nullable=True,
    )

    # 5. Add index.
    op.create_index(
        op.f("ix_it_access_requests_request_type"),
        "it_access_requests",
        ["request_type"],
        unique=False,
    )


def downgrade() -> None:
    # Refuse downgrade if additional access requests exist.
    connection = op.get_bind()

    additional_requests = connection.execute(
        sa.text(
            """
            SELECT COUNT(*)
            FROM it_access_requests
            WHERE onboarding_id IS NULL
            """
        )
    ).scalar_one()

    if additional_requests:
        raise RuntimeError(
            "Cannot downgrade: additional access requests exist "
            "without onboarding_id. Archive or remove them first."
        )

    op.drop_index(
        op.f("ix_it_access_requests_request_type"),
        table_name="it_access_requests",
    )

    op.alter_column(
        "it_access_requests",
        "onboarding_id",
        existing_type=sa.INTEGER(),
        nullable=False,
    )

    op.drop_column(
        "it_access_requests",
        "request_type",
    )
