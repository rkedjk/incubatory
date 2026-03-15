import datetime as dt
import enum

from sqlalchemy import Date, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from incubatory.db import Base


class IncubatorKind(str, enum.Enum):
    SETTER_1000 = "setter_1000"
    UNIVERSAL_1000 = "universal_1000"
    UNIVERSAL_500 = "universal_500"
    TWO_CHAMBER = "two_chamber"


class ChamberRole(str, enum.Enum):
    SETTER = "setter"
    HATCHER = "hatcher"


class BatchStatus(str, enum.Enum):
    PLANNED = "planned"
    CANCELLED = "cancelled"


class StageType(str, enum.Enum):
    SETTER = "setter"
    HATCHER = "hatcher"
    SINGLE = "single"


class Incubator(Base):
    __tablename__ = "incubators"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    kind: Mapped[IncubatorKind] = mapped_column(Enum(IncubatorKind))
    capacity: Mapped[int] = mapped_column(Integer)
    notes: Mapped[str | None] = mapped_column(Text(), nullable=True)

    chambers: Mapped[list["IncubatorChamber"]] = relationship(
        back_populates="incubator", cascade="all, delete-orphan"
    )


class IncubatorChamber(Base):
    __tablename__ = "incubator_chambers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    incubator_id: Mapped[int] = mapped_column(ForeignKey("incubators.id"))
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[ChamberRole] = mapped_column(Enum(ChamberRole))
    capacity: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer, default=0)

    incubator: Mapped["Incubator"] = relationship(back_populates="chambers")


class BirdType(Base):
    __tablename__ = "bird_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    cycle_days: Mapped[int] = mapped_column(Integer)
    allow_staged_loading: Mapped[bool] = mapped_column(default=False)
    color: Mapped[str] = mapped_column(String(20))


class Batch(Base):
    __tablename__ = "batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bird_type_id: Mapped[int] = mapped_column(ForeignKey("bird_types.id"))
    name: Mapped[str] = mapped_column(String(120))
    volume: Mapped[int] = mapped_column(Integer)
    set_date: Mapped[dt.date] = mapped_column(Date)
    hatch_date: Mapped[dt.date] = mapped_column(Date)
    status: Mapped[BatchStatus] = mapped_column(Enum(BatchStatus), default=BatchStatus.PLANNED)
    notes: Mapped[str | None] = mapped_column(Text(), nullable=True)

    bird_type: Mapped["BirdType"] = relationship()
    stages: Mapped[list["BatchStage"]] = relationship(
        back_populates="batch", cascade="all, delete-orphan", order_by="BatchStage.start_date"
    )


class BatchStage(Base):
    __tablename__ = "batch_stages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("batches.id"))
    stage_type: Mapped[StageType] = mapped_column(Enum(StageType))
    resource_kind: Mapped[str] = mapped_column(String(20))
    incubator_id: Mapped[int | None] = mapped_column(ForeignKey("incubators.id"), nullable=True)
    chamber_id: Mapped[int | None] = mapped_column(
        ForeignKey("incubator_chambers.id"), nullable=True
    )
    start_date: Mapped[dt.date] = mapped_column(Date)
    end_date: Mapped[dt.date] = mapped_column(Date)
    volume: Mapped[int] = mapped_column(Integer)

    batch: Mapped["Batch"] = relationship(back_populates="stages")
    incubator: Mapped["Incubator | None"] = relationship()
    chamber: Mapped["IncubatorChamber | None"] = relationship()


class IncubatorDowntime(Base):
    __tablename__ = "incubator_downtimes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    incubator_id: Mapped[int | None] = mapped_column(ForeignKey("incubators.id"), nullable=True)
    chamber_id: Mapped[int | None] = mapped_column(
        ForeignKey("incubator_chambers.id"), nullable=True
    )
    reason: Mapped[str] = mapped_column(String(160))
    start_date: Mapped[dt.date] = mapped_column(Date)
    end_date: Mapped[dt.date] = mapped_column(Date)

    incubator: Mapped["Incubator | None"] = relationship()
    chamber: Mapped["IncubatorChamber | None"] = relationship()
