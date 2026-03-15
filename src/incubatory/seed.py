import datetime as dt

from sqlalchemy import select
from sqlalchemy.orm import Session

from incubatory.models import (
    Batch,
    BatchStage,
    BatchStatus,
    BirdType,
    ChamberRole,
    Incubator,
    IncubatorChamber,
    IncubatorKind,
    StageType,
)


def seed_database(session: Session) -> None:
    if session.scalar(select(Incubator.id).limit(1)) is not None:
        return

    setter = Incubator(name="Предварительный 1000 №1", kind=IncubatorKind.SETTER_1000, capacity=1000)
    universal = Incubator(name="Универсальный 1000 №1", kind=IncubatorKind.UNIVERSAL_1000, capacity=1000)
    small = Incubator(name="Универсальный 500 №1", kind=IncubatorKind.UNIVERSAL_500, capacity=500)
    duo = Incubator(name="Двухкамерный №1", kind=IncubatorKind.TWO_CHAMBER, capacity=900)
    duo.chambers = [
        IncubatorChamber(name="Камера предварительная", role=ChamberRole.SETTER, capacity=600, position=1),
        IncubatorChamber(name="Камера выводная", role=ChamberRole.HATCHER, capacity=300, position=2),
    ]
    session.add_all([setter, universal, small, duo])

    chicken = BirdType(name="Курица", cycle_days=21, allow_staged_loading=False, color="#d20f39")
    quail = BirdType(name="Перепел", cycle_days=17, allow_staged_loading=False, color="#df8e1d")
    color_bird = BirdType(
        name="Цветная птица", cycle_days=24, allow_staged_loading=True, color="#1e66f5"
    )
    session.add_all([chicken, quail, color_bird])
    session.flush()

    batch = Batch(
        name="Старт сезона",
        bird_type_id=chicken.id,
        volume=480,
        set_date=dt.date(2026, 3, 16),
        hatch_date=dt.date(2026, 4, 5),
        status=BatchStatus.PLANNED,
        notes="Демо-партия",
    )
    batch.stages = [
        BatchStage(
            stage_type=StageType.SETTER,
            resource_kind="incubator",
            incubator_id=universal.id,
            start_date=dt.date(2026, 3, 16),
            end_date=dt.date(2026, 4, 1),
            volume=480,
        ),
        BatchStage(
            stage_type=StageType.HATCHER,
            resource_kind="chamber",
            chamber_id=duo.chambers[1].id,
            start_date=dt.date(2026, 4, 2),
            end_date=dt.date(2026, 4, 5),
            volume=480,
        ),
    ]
    session.add(batch)
    session.commit()
