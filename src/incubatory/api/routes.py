from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from incubatory.db import get_db
from incubatory.models import (
    Batch,
    BatchStage,
    BatchStatus,
    BirdType,
    Incubator,
    IncubatorChamber,
    IncubatorDowntime,
    StageType,
)
from incubatory.schemas import (
    BatchDetailsRead,
    BatchDraft,
    BatchPreviewResponse,
    BatchRead,
    BirdTypeCreate,
    BirdTypeRead,
    ChamberCreate,
    DowntimeCreate,
    DowntimeRead,
    IncubatorCreate,
    IncubatorRead,
    IssueRead,
)
from incubatory.seed import seed_database
from incubatory.services.planner import batch_issues, load_batches_with_stages, validate_batch_draft


router = APIRouter(prefix="/api")


@router.get("/health")
def api_healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/seed", status_code=status.HTTP_204_NO_CONTENT)
def seed(session: Session = Depends(get_db)) -> None:
    seed_database(session)


@router.get("/incubators", response_model=list[IncubatorRead])
def list_incubators(session: Session = Depends(get_db)) -> list[Incubator]:
    return session.scalars(select(Incubator).options(selectinload(Incubator.chambers))).all()


@router.post("/incubators", response_model=IncubatorRead, status_code=status.HTTP_201_CREATED)
def create_incubator(payload: IncubatorCreate, session: Session = Depends(get_db)) -> Incubator:
    incubator = Incubator(**payload.model_dump())
    session.add(incubator)
    session.commit()
    session.refresh(incubator)
    return incubator


@router.post("/incubators/{incubator_id}/chambers", response_model=IncubatorRead)
def create_chamber(
    incubator_id: int,
    payload: ChamberCreate,
    session: Session = Depends(get_db),
) -> Incubator:
    incubator = session.get(Incubator, incubator_id)
    if incubator is None:
        raise HTTPException(status_code=404, detail="Инкубатор не найден.")
    session.add(IncubatorChamber(incubator_id=incubator_id, **payload.model_dump()))
    session.commit()
    refreshed = session.scalar(
        select(Incubator).options(selectinload(Incubator.chambers)).where(Incubator.id == incubator_id)
    )
    assert refreshed is not None
    return refreshed


@router.get("/bird-types", response_model=list[BirdTypeRead])
def list_bird_types(session: Session = Depends(get_db)) -> list[BirdType]:
    return session.scalars(select(BirdType).order_by(BirdType.name)).all()


@router.post("/bird-types", response_model=BirdTypeRead, status_code=status.HTTP_201_CREATED)
def create_bird_type(payload: BirdTypeCreate, session: Session = Depends(get_db)) -> BirdType:
    bird_type = BirdType(**payload.model_dump())
    session.add(bird_type)
    session.commit()
    session.refresh(bird_type)
    return bird_type


@router.get("/downtimes", response_model=list[DowntimeRead])
def list_downtimes(session: Session = Depends(get_db)) -> list[IncubatorDowntime]:
    return session.scalars(select(IncubatorDowntime).order_by(IncubatorDowntime.start_date)).all()


@router.post("/downtimes", response_model=DowntimeRead, status_code=status.HTTP_201_CREATED)
def create_downtime(payload: DowntimeCreate, session: Session = Depends(get_db)) -> IncubatorDowntime:
    if payload.incubator_id is None and payload.chamber_id is None:
        raise HTTPException(status_code=400, detail="Нужно указать инкубатор или камеру.")
    downtime = IncubatorDowntime(**payload.model_dump())
    session.add(downtime)
    session.commit()
    session.refresh(downtime)
    return downtime


@router.post("/batches/preview", response_model=BatchPreviewResponse)
def preview_batch(payload: BatchDraft, session: Session = Depends(get_db)) -> BatchPreviewResponse:
    issues, stages, hatch_date = validate_batch_draft(session, payload)
    return BatchPreviewResponse(
        can_save=all(issue.level != "conflict" for issue in issues),
        hatch_date=hatch_date,
        issues=issues,
        stages=stages,
    )


@router.get("/batches", response_model=list[BatchRead])
def list_batches(session: Session = Depends(get_db)) -> list[Batch]:
    return session.scalars(select(Batch).order_by(Batch.set_date)).all()


@router.post("/batches", response_model=BatchDetailsRead, status_code=status.HTTP_201_CREATED)
def create_batch(payload: BatchDraft, session: Session = Depends(get_db)) -> BatchDetailsRead:
    batch = Batch(status=BatchStatus.PLANNED)
    _apply_batch_draft(batch=batch, payload=payload, session=session)
    session.add(batch)
    session.commit()
    return get_batch(batch.id, session)


@router.put("/batches/{batch_id}", response_model=BatchDetailsRead)
def update_batch(
    batch_id: int,
    payload: BatchDraft,
    session: Session = Depends(get_db),
) -> BatchDetailsRead:
    batch = session.scalar(select(Batch).options(selectinload(Batch.stages)).where(Batch.id == batch_id))
    if batch is None:
        raise HTTPException(status_code=404, detail="Партия не найдена.")

    _apply_batch_draft(batch=batch, payload=payload, session=session, existing_batch_id=batch.id)
    session.commit()
    return get_batch(batch.id, session)


@router.get("/batches/{batch_id}", response_model=BatchDetailsRead)
def get_batch(batch_id: int, session: Session = Depends(get_db)) -> BatchDetailsRead:
    batch = session.scalar(
        select(Batch)
        .options(
            selectinload(Batch.bird_type),
            selectinload(Batch.stages).selectinload(BatchStage.incubator),
            selectinload(Batch.stages).selectinload(BatchStage.chamber).selectinload(
                IncubatorChamber.incubator
            ),
        )
        .where(Batch.id == batch_id)
    )
    if batch is None:
        raise HTTPException(status_code=404, detail="Партия не найдена.")

    issues = batch_issues(session, batch)
    stages = [
        {
            "id": stage.id,
            "stage_type": stage.stage_type,
            "resource_kind": stage.resource_kind,
            "resource_id": stage.incubator_id if stage.resource_kind == "incubator" else stage.chamber_id,
            "start_date": stage.start_date,
            "end_date": stage.end_date,
            "resource_name": (
                stage.incubator.name
                if stage.resource_kind == "incubator" and stage.incubator is not None
                else f"{stage.chamber.incubator.name} / {stage.chamber.name}"
            ),
        }
        for stage in batch.stages
    ]
    return BatchDetailsRead(
        **BatchRead.model_validate(batch).model_dump(),
        bird_type=BirdTypeRead.model_validate(batch.bird_type),
        stages=stages,
        issues=issues,
    )


@router.post("/batches/{batch_id}/cancel", response_model=BatchRead)
def cancel_batch(batch_id: int, session: Session = Depends(get_db)) -> Batch:
    batch = session.get(Batch, batch_id)
    if batch is None:
        raise HTTPException(status_code=404, detail="Партия не найдена.")
    batch.status = BatchStatus.CANCELLED
    session.commit()
    session.refresh(batch)
    return batch


def _apply_batch_draft(
    batch: Batch,
    payload: BatchDraft,
    session: Session,
    existing_batch_id: int | None = None,
) -> None:
    issues, _, hatch_date = validate_batch_draft(session, payload, existing_batch_id=existing_batch_id)
    if any(issue.level == "conflict" for issue in issues):
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Партия содержит конфликты.",
                "issues": [issue.model_dump() for issue in issues],
            },
        )

    batch.name = payload.name
    batch.bird_type_id = payload.bird_type_id
    batch.volume = payload.volume
    batch.set_date = payload.set_date
    batch.hatch_date = hatch_date
    batch.notes = payload.notes
    batch.status = BatchStatus.PLANNED

    batch.stages.clear()
    session.flush()

    for stage in payload.stages:
        stage_data = {
            "stage_type": stage.stage_type,
            "resource_kind": stage.resource_kind,
            "start_date": stage.start_date,
            "end_date": stage.end_date,
            "volume": payload.volume,
        }
        if stage.resource_kind == "incubator":
            stage_data["incubator_id"] = stage.resource_id
            stage_data["chamber_id"] = None
        else:
            stage_data["incubator_id"] = None
            stage_data["chamber_id"] = stage.resource_id
        batch.stages.append(BatchStage(**stage_data))


@router.get("/overview")
def overview(
    start_date: dt.date | None = Query(default=None),
    end_date: dt.date | None = Query(default=None),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    if not isinstance(start_date, dt.date):
        start_date = None
    if not isinstance(end_date, dt.date):
        end_date = None
    seed_database(session)
    batches = load_batches_with_stages(session)
    incubators = session.scalars(select(Incubator).options(selectinload(Incubator.chambers))).all()

    resources: list[dict[str, object]] = []
    resource_capacity: dict[str, int] = {}
    for incubator in incubators:
        if incubator.kind.value == "two_chamber":
            for chamber in sorted(incubator.chambers, key=lambda item: item.position):
                resource_id = f"chamber:{chamber.id}"
                resources.append(
                    {
                        "id": resource_id,
                        "name": chamber.name,
                        "kind": chamber.role.value,
                        "capacity": chamber.capacity,
                        "parent_name": incubator.name,
                    }
                )
                resource_capacity[resource_id] = chamber.capacity
        else:
            resource_id = f"incubator:{incubator.id}"
            resources.append(
                {
                    "id": resource_id,
                    "name": incubator.name,
                    "kind": incubator.kind.value,
                    "capacity": incubator.capacity,
                    "parent_name": None,
                }
            )
            resource_capacity[resource_id] = incubator.capacity

    if not batches:
        today = dt.date.today()
        return {"start_date": today, "end_date": today, "resources": resources, "stages": [], "heatmap": []}

    stage_rows: list[dict[str, object]] = []
    all_dates: list[dt.date] = []
    heatmap_lookup: dict[tuple[str, dt.date], dict[str, object]] = {}
    for batch in batches:
        issues = batch_issues(session, batch)
        issue_flags = {
            "conflict": any(issue.level == "conflict" for issue in issues),
            "warning": any(issue.level == "warning" for issue in issues),
        }
        for stage in batch.stages:
            resource_id = (
                f"incubator:{stage.incubator_id}"
                if stage.resource_kind == "incubator"
                else f"chamber:{stage.chamber_id}"
            )
            stage_rows.append(
                {
                    "id": stage.id,
                    "batch_id": batch.id,
                    "batch_name": batch.name,
                    "bird_name": batch.bird_type.name,
                    "color": batch.bird_type.color,
                    "resource_id": resource_id,
                    "start_date": stage.start_date,
                    "end_date": stage.end_date,
                    "volume": stage.volume,
                    "stage_type": stage.stage_type.value,
                    "issues": [issue.model_dump() for issue in issues],
                }
            )
            cursor = stage.start_date
            while cursor <= stage.end_date:
                key = (resource_id, cursor)
                current = heatmap_lookup.get(
                    key,
                    {
                        "resource_id": resource_id,
                        "date": cursor,
                        "load_ratio": 0.0,
                        "has_conflict": False,
                        "has_warning": False,
                    },
                )
                current["load_ratio"] = min(
                    1.0,
                    float(current["load_ratio"]) + (stage.volume / resource_capacity[resource_id]),
                )
                current["has_conflict"] = bool(current["has_conflict"] or issue_flags["conflict"])
                current["has_warning"] = bool(current["has_warning"] or issue_flags["warning"])
                heatmap_lookup[key] = current
                all_dates.append(cursor)
                cursor += dt.timedelta(days=1)

    result_start = start_date or min(all_dates)
    result_end = end_date or max(all_dates)
    heatmap = [
        cell
        for cell in sorted(heatmap_lookup.values(), key=lambda item: (item["date"], item["resource_id"]))
        if result_start <= cell["date"] <= result_end
    ]
    stage_rows = [
        row for row in stage_rows if row["end_date"] >= result_start and row["start_date"] <= result_end
    ]
    return {
        "start_date": result_start,
        "end_date": result_end,
        "resources": resources,
        "stages": stage_rows,
        "heatmap": heatmap,
    }


@router.get("/season-overview")
def season_overview(
    start_date: dt.date | None = Query(default=None),
    end_date: dt.date | None = Query(default=None),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    raw = overview(start_date=start_date, end_date=end_date, session=session)
    start = raw["start_date"]
    end = raw["end_date"]
    resource_lookup = {resource["id"]: resource for resource in raw["resources"]}

    issues_by_batch: dict[str, list[dict[str, object]]] = {}
    issues_by_stage: dict[str, list[dict[str, object]]] = {}
    batches_by_id: dict[str, dict[str, object]] = {}
    for stage_row in raw["stages"]:
        batch_id = str(stage_row["batch_id"])
        stage_id = str(stage_row["id"])
        mapped_issues = []
        for index, issue in enumerate(stage_row["issues"], start=1):
            mapped_issue = {
                "id": f"{batch_id}-{stage_id}-issue-{index}",
                "severity": issue["level"],
                "message": issue["message"],
                "batchId": batch_id,
                "resourceId": stage_row["resource_id"],
            }
            mapped_issues.append(mapped_issue)
        issues_by_stage[stage_id] = mapped_issues
        issues_by_batch.setdefault(batch_id, []).extend(mapped_issues)
        batch = batches_by_id.setdefault(
            batch_id,
            {
                "id": batch_id,
                "birdType": stage_row["bird_name"],
                "quantity": stage_row["volume"],
                "setDate": None,
                "hatchDate": None,
                "status": "Запланирована",
                "notes": None,
                "stages": [],
                "issues": [],
            },
        )
        batch["setDate"] = (
            stage_row["start_date"].isoformat()
            if batch["setDate"] is None or stage_row["start_date"] < dt.date.fromisoformat(batch["setDate"])
            else batch["setDate"]
        )
        batch["hatchDate"] = (
            stage_row["end_date"].isoformat()
            if batch["hatchDate"] is None or stage_row["end_date"] > dt.date.fromisoformat(batch["hatchDate"])
            else batch["hatchDate"]
        )
        batch["stages"].append(
            {
                "id": stage_id,
                "batchId": batch_id,
                "resourceId": stage_row["resource_id"],
                "resourceName": _resource_display_name(resource_lookup[stage_row["resource_id"]]),
                "stageLabel": _stage_label(stage_row["stage_type"]),
                "birdType": stage_row["bird_name"],
                "birdColor": stage_row["color"],
                "quantity": stage_row["volume"],
                "startDate": stage_row["start_date"].isoformat(),
                "endDate": stage_row["end_date"].isoformat(),
                "issues": mapped_issues,
            }
        )

    for batch_id, batch in batches_by_id.items():
        deduped = _dedupe_issues(issues_by_batch.get(batch_id, []))
        batch["issues"] = deduped
        if any(issue["severity"] == "conflict" for issue in deduped):
            batch["status"] = "Конфликт"
        elif deduped:
            batch["status"] = "Требует внимания"

    day_totals: dict[str, dict[str, float | int | str]] = {}
    for cell in raw["heatmap"]:
        key = cell["date"].isoformat()
        current = day_totals.setdefault(key, {"date": key, "load": 0.0, "issues": 0, "samples": 0})
        current["load"] = float(current["load"]) + float(cell["load_ratio"])
        current["issues"] = int(current["issues"]) + int(cell["has_conflict"]) + int(cell["has_warning"])
        current["samples"] = int(current["samples"]) + 1

    heatmap = [
        {
            "date": value["date"],
            "load": round(float(value["load"]) / max(1, int(value["samples"])), 2),
            "issues": int(value["issues"]),
        }
        for _, value in sorted(day_totals.items())
    ]
    resources = [
        {
            "id": resource["id"],
            "name": _resource_display_name(resource),
            "incubatorType": _resource_type_label(resource),
            "capacity": resource["capacity"],
            "chamberKind": _resource_chamber_label(resource),
            "parentName": resource["parent_name"],
        }
        for resource in raw["resources"]
    ]
    all_issues = _dedupe_issues([issue for batch in batches_by_id.values() for issue in batch["issues"]])
    return {
        "seasonLabel": f"Сезон {start.strftime('%d.%m.%Y')} - {end.strftime('%d.%m.%Y')}",
        "dateRange": {"start": start.isoformat(), "end": end.isoformat()},
        "resources": resources,
        "heatmap": heatmap,
        "batches": list(batches_by_id.values()),
        "issues": all_issues,
    }


def _stage_label(stage_type: str) -> str:
    return {
        StageType.SETTER.value: "Предварительный этап",
        StageType.HATCHER.value: "Вывод",
        StageType.SINGLE.value: "Полный цикл",
    }.get(stage_type, "Этап")


def _resource_display_name(resource: dict[str, object]) -> str:
    if resource["parent_name"]:
        return f"{resource['parent_name']} / {resource['name']}"
    return str(resource["name"])


def _resource_type_label(resource: dict[str, object]) -> str:
    return {
        "setter_1000": "Предварительный 1000",
        "universal_1000": "Универсальный 1000",
        "universal_500": "Универсальный 500",
        "two_chamber": "Двухкамерный",
        "setter": "Двухкамерный",
        "hatcher": "Двухкамерный",
    }.get(str(resource["kind"]), "Инкубатор")


def _resource_chamber_label(resource: dict[str, object]) -> str | None:
    return {
        "setter": "Предварительная камера",
        "hatcher": "Выводная камера",
    }.get(str(resource["kind"]))


def _dedupe_issues(issues: list[dict[str, object]]) -> list[dict[str, object]]:
    seen: set[tuple[str, str, str | None]] = set()
    result = []
    for issue in issues:
        key = (
            str(issue["severity"]),
            str(issue["message"]),
            str(issue.get("resourceId")),
        )
        if key in seen:
            continue
        seen.add(key)
        result.append(issue)
    return result
