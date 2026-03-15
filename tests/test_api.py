import datetime as dt

from incubatory.api.routes import (
    cancel_batch,
    create_batch,
    overview,
    preview_batch,
    season_overview,
    seed,
    update_batch,
)
from incubatory.schemas import BatchDraft


def next_weekday(target: int) -> dt.date:
    today = dt.date.today()
    delta = (target - today.weekday()) % 7
    return today + dt.timedelta(days=delta)


def test_seed_and_overview(session):
    seed(session)

    data = overview(session=session)
    assert data["resources"]
    assert data["stages"]
    assert data["heatmap"]


def test_batch_preview_returns_warning(session):
    seed(session)
    draft = BatchDraft(
        name="Пробный preview",
        bird_type_id=1,
        volume=80,
        set_date=next_weekday(2),
        stages=[
            {
                "stage_type": "single",
                "resource_kind": "incubator",
                "resource_id": 3,
                "start_date": next_weekday(2),
                "end_date": next_weekday(2) + dt.timedelta(days=18),
            }
        ],
    )

    payload = preview_batch(draft, session=session)
    assert any(issue.code == "set_window" for issue in payload.issues)


def test_create_and_cancel_batch(session):
    seed(session)
    monday = next_weekday(0)
    created = create_batch(
        BatchDraft(
            name="Новая партия",
            bird_type_id=1,
            volume=60,
            set_date=monday,
            stages=[
                {
                    "stage_type": "single",
                    "resource_kind": "incubator",
                    "resource_id": 3,
                    "start_date": monday,
                    "end_date": monday + dt.timedelta(days=18),
                }
            ],
        ),
        session=session,
    )
    cancelled = cancel_batch(created.id, session=session)
    assert cancelled.status.value == "cancelled"


def test_update_batch_replaces_stage_and_dates(session):
    seed(session)
    monday = next_weekday(0)
    created = create_batch(
        BatchDraft(
            name="Редактируемая партия",
            bird_type_id=1,
            volume=60,
            set_date=monday,
            stages=[
                {
                    "stage_type": "single",
                    "resource_kind": "incubator",
                    "resource_id": 3,
                    "start_date": monday,
                    "end_date": monday + dt.timedelta(days=18),
                }
            ],
        ),
        session=session,
    )

    moved = update_batch(
        created.id,
        BatchDraft(
            name="Редактируемая партия",
            bird_type_id=1,
            volume=55,
            set_date=monday + dt.timedelta(days=1),
            stages=[
                {
                    "stage_type": "single",
                    "resource_kind": "incubator",
                    "resource_id": 1,
                    "start_date": monday + dt.timedelta(days=1),
                    "end_date": monday + dt.timedelta(days=19),
                }
            ],
        ),
        session=session,
    )

    assert moved.volume == 55
    assert moved.set_date == monday + dt.timedelta(days=1)
    assert len(moved.stages) == 1
    assert moved.stages[0].resource_id == 1


def test_season_overview_is_frontend_ready(session):
    seed(session)
    payload = season_overview(session=session)
    assert payload["resources"]
    assert payload["batches"]
    assert payload["seasonLabel"]
