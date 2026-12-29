"""Create lessons and lesson_minutes."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lessons",
        sa.Column("id", sa.Uuid(), server_default=sa.func.gen_random_uuid(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_lessons")),
        sa.CheckConstraint(
            "source IN ('sample', 'video', 'webcam')", name=op.f("ck_lessons_known_source")
        ),
        sa.CheckConstraint("duration_seconds >= 0", name=op.f("ck_lessons_duration_not_negative")),
    )
    op.create_table(
        "lesson_minutes",
        sa.Column("lesson_id", sa.Uuid(), nullable=False),
        sa.Column("minute", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("faces_found", sa.Integer(), nullable=False),
        sa.Column("facing_front", sa.Integer(), nullable=False),
        sa.Column("looking_down", sa.Integer(), nullable=False),
        sa.Column("turned_away", sa.Integer(), nullable=False),
        sa.Column("unclear", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("lesson_id", "minute", name=op.f("pk_lesson_minutes")),
        sa.ForeignKeyConstraint(
            ["lesson_id"],
            ["lessons.id"],
            name=op.f("fk_lesson_minutes_lesson_id"),
            ondelete="CASCADE",
        ),
        sa.CheckConstraint(
            "minute >= 0 AND faces_found >= 0 AND facing_front >= 0"
            " AND looking_down >= 0 AND turned_away >= 0 AND unclear >= 0",
            name=op.f("ck_lesson_minutes_not_negative"),
        ),
        sa.CheckConstraint(
            "facing_front + looking_down + turned_away + unclear = faces_found",
            name=op.f("ck_lesson_minutes_groups_add_up"),
        ),
    )


def downgrade() -> None:
    op.drop_table("lesson_minutes")
    op.drop_table("lessons")
