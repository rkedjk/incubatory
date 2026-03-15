"""Initial schema."""

from alembic import op
import sqlalchemy as sa


revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    incubator_kind = sa.Enum("SETTER_1000", "UNIVERSAL_1000", "UNIVERSAL_500", "TWO_CHAMBER", name="incubatorkind")
    chamber_role = sa.Enum("SETTER", "HATCHER", name="chamberrole")
    batch_status = sa.Enum("PLANNED", "CANCELLED", name="batchstatus")
    stage_type = sa.Enum("SETTER", "HATCHER", "SINGLE", name="stagetype")
    incubator_kind.create(op.get_bind(), checkfirst=True)
    chamber_role.create(op.get_bind(), checkfirst=True)
    batch_status.create(op.get_bind(), checkfirst=True)
    stage_type.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "incubators",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False, unique=True),
        sa.Column("kind", incubator_kind, nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
    )
    op.create_table(
        "bird_types",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False, unique=True),
        sa.Column("cycle_days", sa.Integer(), nullable=False),
        sa.Column("allow_staged_loading", sa.Boolean(), nullable=False),
        sa.Column("color", sa.String(length=20), nullable=False),
    )
    op.create_table(
        "incubator_chambers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("incubator_id", sa.Integer(), sa.ForeignKey("incubators.id"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("role", chamber_role, nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
    )
    op.create_table(
        "batches",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("bird_type_id", sa.Integer(), sa.ForeignKey("bird_types.id"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("volume", sa.Integer(), nullable=False),
        sa.Column("set_date", sa.Date(), nullable=False),
        sa.Column("hatch_date", sa.Date(), nullable=False),
        sa.Column("status", batch_status, nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
    )
    op.create_table(
        "batch_stages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("batch_id", sa.Integer(), sa.ForeignKey("batches.id"), nullable=False),
        sa.Column("stage_type", stage_type, nullable=False),
        sa.Column("resource_kind", sa.String(length=20), nullable=False),
        sa.Column("incubator_id", sa.Integer(), sa.ForeignKey("incubators.id"), nullable=True),
        sa.Column("chamber_id", sa.Integer(), sa.ForeignKey("incubator_chambers.id"), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("volume", sa.Integer(), nullable=False),
    )
    op.create_table(
        "incubator_downtimes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("incubator_id", sa.Integer(), sa.ForeignKey("incubators.id"), nullable=True),
        sa.Column("chamber_id", sa.Integer(), sa.ForeignKey("incubator_chambers.id"), nullable=True),
        sa.Column("reason", sa.String(length=160), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("incubator_downtimes")
    op.drop_table("batch_stages")
    op.drop_table("batches")
    op.drop_table("incubator_chambers")
    op.drop_table("bird_types")
    op.drop_table("incubators")
