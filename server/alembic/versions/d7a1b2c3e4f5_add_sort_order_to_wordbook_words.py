"""add sort_order to wordbook_words (user-defined word order)

Revision ID: d7a1b2c3e4f5
Revises: b4c5d6e7f8a9
Create Date: 2026-12-10 00:00:00.000000

Existing rows are numbered per wordbook in id order, which is the order the words were
already shown in, so nothing visibly changes until a user reorders a wordbook. Column add
only (no new table), so no RLS change is needed.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd7a1b2c3e4f5'
down_revision: Union[str, Sequence[str], None] = 'b4c5d6e7f8a9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'wordbook_words',
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
    )
    op.execute(
        """
        UPDATE wordbook_words
        SET sort_order = ranked.position
        FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY wordbook_id ORDER BY id) - 1 AS position
            FROM wordbook_words
        ) AS ranked
        WHERE wordbook_words.id = ranked.id
        """
    )


def downgrade() -> None:
    op.drop_column('wordbook_words', 'sort_order')
