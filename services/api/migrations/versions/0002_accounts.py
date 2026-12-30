"""Add accounts, sessions and attempts. Lessons get an owner and a note, and minutes hold sums."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def stop_if_lessons_exist() -> None:
    """Old rows would hold averages and no owner, so never guess what they mean."""
    found = op.get_bind().execute(
        sa.text("SELECT EXISTS (SELECT FROM lessons) OR EXISTS (SELECT FROM lesson_minutes)")
    )
    if found.scalar_one():
        raise RuntimeError("The lesson tables are not empty. Nothing was changed.")


def upgrade() -> None:
    op.execute("LOCK TABLE lessons, lesson_minutes IN ACCESS EXCLUSIVE MODE")
    stop_if_lessons_exist()

    op.create_table(
        "accounts",
        sa.Column("id", sa.Uuid(), server_default=sa.func.gen_random_uuid(), nullable=False),
        sa.Column("username", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("recovery_hash", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_accounts")),
        sa.UniqueConstraint("username", name=op.f("uq_accounts_username")),
    )
    op.create_table(
        "sessions",
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("account_id", sa.Uuid(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("token_hash", name=op.f("pk_sessions")),
        sa.ForeignKeyConstraint(
            ["account_id"],
            ["accounts.id"],
            name=op.f("fk_sessions_account_id"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(op.f("ix_sessions_account_id"), "sessions", ["account_id"])
    op.create_table(
        "attempts",
        sa.Column("key_hash", sa.Text(), nullable=False),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key_hash", name=op.f("pk_attempts")),
    )

    op.alter_column("lessons", "id", server_default=None)
    op.add_column("lessons", sa.Column("account_id", sa.Uuid(), nullable=False))
    op.add_column("lessons", sa.Column("note", sa.Text(), nullable=False))
    op.create_foreign_key(
        op.f("fk_lessons_account_id"),
        "lessons",
        "accounts",
        ["account_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_lessons_account_id_started_at", "lessons", ["account_id", "started_at"])

    # The checks on lesson_minutes follow the new column name by themselves.
    op.alter_column("lesson_minutes", "faces_found", new_column_name="heads_found")
    op.add_column("lesson_minutes", sa.Column("frames", sa.Integer(), nullable=False))
    op.create_check_constraint(op.f("ck_lesson_minutes_has_frames"), "lesson_minutes", "frames > 0")


def downgrade() -> None:
    stop_if_lessons_exist()
    op.drop_constraint(op.f("ck_lesson_minutes_has_frames"), "lesson_minutes")
    op.drop_column("lesson_minutes", "frames")
    op.alter_column("lesson_minutes", "heads_found", new_column_name="faces_found")
    op.drop_index("ix_lessons_account_id_started_at", "lessons")
    op.drop_constraint(op.f("fk_lessons_account_id"), "lessons")
    op.drop_column("lessons", "note")
    op.drop_column("lessons", "account_id")
    op.alter_column("lessons", "id", server_default=sa.func.gen_random_uuid())
    op.drop_table("attempts")
    op.drop_table("sessions")
    op.drop_table("accounts")
