import datetime as dt
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from incubatory.models import (
    Batch,
    BatchStage,
    BatchStatus,
    BirdType,
    ChamberRole,
    Incubator,
    IncubatorChamber,
    IncubatorDowntime,
    IncubatorKind,
    StageType,
)
from incubatory.schemas import BatchDraft, IssueRead, StagePreview


@dataclass
class ResourceRef:
    resource_kind: str
    resource_id: int
    name: str
    capacity: int
    incubator_kind: IncubatorKind
    chamber_role: ChamberRole | None = None


def resolve_resource(session: Session, resource_kind: str, resource_id: int) -> ResourceRef | None:
    if resource_kind == "incubator":
        incubator = session.get(Incubator, resource_id)
        if incubator is None or incubator.kind == IncubatorKind.TWO_CHAMBER:
            return None
        return ResourceRef(
            resource_kind="incubator",
            resource_id=incubator.id,
            name=incubator.name,
            capacity=incubator.capacity,
            incubator_kind=incubator.kind,
        )

    chamber = session.get(IncubatorChamber, resource_id)
    if chamber is None:
        return None
    return ResourceRef(
        resource_kind="chamber",
        resource_id=chamber.id,
        name=f"{chamber.incubator.name} / {chamber.name}",
        capacity=chamber.capacity,
        incubator_kind=chamber.incubator.kind,
        chamber_role=chamber.role,
    )


def dates_overlap(start_a: dt.date, end_a: dt.date, start_b: dt.date, end_b: dt.date) -> bool:
    return start_a <= end_b and start_b <= end_a


def validate_batch_draft(
    session: Session, draft: BatchDraft, *, existing_batch_id: int | None = None
) -> tuple[list[IssueRead], list[StagePreview], dt.date]:
    bird = session.get(BirdType, draft.bird_type_id)
    if bird is None:
        raise ValueError("Вид птицы не найден.")

    issues: list[IssueRead] = []
    stage_previews: list[StagePreview] = []
    if not draft.stages:
        issues.append(IssueRead(level="conflict", code="no_stages", message="Не задан ни один этап."))
        return issues, stage_previews, draft.set_date
    hatch_date = max(stage.end_date for stage in draft.stages)
    sorted_stages = sorted(draft.stages, key=lambda item: item.start_date)

    if len(draft.stages) > 1 and not bird.allow_staged_loading:
        issues.append(
            IssueRead(
                level="warning",
                code="staged_loading",
                message=f"Для вида «{bird.name}» поэтапная загрузка нежелательна.",
            )
        )

    if draft.set_date.weekday() not in (0, 1):
        issues.append(
            IssueRead(
                level="warning",
                code="set_window",
                message="Дата закладки выходит за окно поставки (понедельник-вторник).",
            )
        )

    if hatch_date.weekday() not in (5, 6):
        issues.append(
            IssueRead(
                level="warning",
                code="hatch_window",
                message="Ожидаемый вывод выходит за целевое окно (суббота-воскресенье).",
            )
        )

    previous_end: dt.date | None = None
    for index, stage in enumerate(sorted_stages):
        resource = resolve_resource(session, stage.resource_kind, stage.resource_id)
        if resource is None:
            issues.append(
                IssueRead(
                    level="conflict",
                    code="resource_missing",
                    message="Указанный ресурс недоступен для планирования.",
                    stage_index=index,
                )
            )
            continue

        if stage.end_date < stage.start_date:
            issues.append(
                IssueRead(
                    level="conflict",
                    code="bad_dates",
                    message="Дата окончания этапа раньше даты начала.",
                    stage_index=index,
                )
            )

        if draft.volume > resource.capacity:
            issues.append(
                IssueRead(
                    level="conflict",
                    code="capacity",
                    message=f"Объём партии {draft.volume} превышает вместимость ресурса {resource.capacity}.",
                    stage_index=index,
                )
            )

        if stage.resource_kind == "incubator" and stage.stage_type == StageType.HATCHER:
            if resource.incubator_kind == IncubatorKind.SETTER_1000:
                issues.append(
                    IssueRead(
                        level="conflict",
                        code="setter_only",
                        message="Предварительный инкубатор нельзя использовать как выводной.",
                        stage_index=index,
                    )
                )
        if stage.resource_kind == "chamber":
            expected_role = (
                ChamberRole.SETTER
                if stage.stage_type in (StageType.SETTER, StageType.SINGLE)
                else ChamberRole.HATCHER
            )
            if resource.chamber_role != expected_role:
                issues.append(
                    IssueRead(
                        level="conflict",
                        code="wrong_chamber_role",
                        message="Роль камеры не соответствует этапу партии.",
                        stage_index=index,
                    )
                )

        if previous_end and stage.start_date < previous_end:
            issues.append(
                IssueRead(
                    level="conflict",
                    code="stage_order",
                    message="Этапы партии пересекаются между собой.",
                    stage_index=index,
                )
            )
        previous_end = stage.end_date

        stage_previews.append(
            StagePreview(
                stage_type=stage.stage_type,
                resource_kind=stage.resource_kind,
                resource_id=stage.resource_id,
                start_date=stage.start_date,
                end_date=stage.end_date,
                resource_name=resource.name,
            )
        )

    query = select(BatchStage).join(Batch).where(Batch.status != BatchStatus.CANCELLED)
    if existing_batch_id is not None:
        query = query.where(Batch.id != existing_batch_id)
    occupied_stages = session.scalars(query).all()
    downtimes = session.scalars(select(IncubatorDowntime)).all()

    for index, stage in enumerate(sorted_stages):
        for other in occupied_stages:
            same_resource = (
                (stage.resource_kind == "incubator" and other.incubator_id == stage.resource_id)
                or (stage.resource_kind == "chamber" and other.chamber_id == stage.resource_id)
            )
            if same_resource and dates_overlap(stage.start_date, stage.end_date, other.start_date, other.end_date):
                issues.append(
                    IssueRead(
                        level="conflict",
                        code="overlap",
                        message="Ресурс уже занят другой партией в этот период.",
                        stage_index=index,
                    )
                )
                break

        for downtime in downtimes:
            same_resource = (
                (stage.resource_kind == "incubator" and downtime.incubator_id == stage.resource_id)
                or (stage.resource_kind == "chamber" and downtime.chamber_id == stage.resource_id)
            )
            if same_resource and dates_overlap(
                stage.start_date, stage.end_date, downtime.start_date, downtime.end_date
            ):
                issues.append(
                    IssueRead(
                        level="conflict",
                        code="downtime",
                        message=f"Ресурс недоступен: {downtime.reason}.",
                        stage_index=index,
                    )
                )
                break

    return issues, stage_previews, hatch_date


def batch_issues(session: Session, batch: Batch) -> list[IssueRead]:
    draft = BatchDraft(
        name=batch.name,
        bird_type_id=batch.bird_type_id,
        volume=batch.volume,
        set_date=batch.set_date,
        notes=batch.notes,
        stages=[
            {
                "stage_type": stage.stage_type,
                "resource_kind": stage.resource_kind,
                "resource_id": stage.incubator_id if stage.resource_kind == "incubator" else stage.chamber_id,
                "start_date": stage.start_date,
                "end_date": stage.end_date,
            }
            for stage in batch.stages
        ],
    )
    issues, _, _ = validate_batch_draft(session, draft, existing_batch_id=batch.id)
    return issues


def load_batches_with_stages(session: Session) -> list[Batch]:
    return session.scalars(
        select(Batch)
        .options(selectinload(Batch.bird_type), selectinload(Batch.stages))
        .where(Batch.status != BatchStatus.CANCELLED)
        .order_by(Batch.set_date)
    ).all()
