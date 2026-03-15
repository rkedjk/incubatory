import datetime as dt

from incubatory.models import BirdType, Incubator, IncubatorKind
from incubatory.schemas import BatchDraft
from incubatory.services.planner import validate_batch_draft


def test_preview_warns_for_non_window_and_staged_loading(session):
    bird = BirdType(name="Курица тест 1", cycle_days=21, allow_staged_loading=False, color="#d20f39")
    incubator = Incubator(name="Универсальный тест 1", kind=IncubatorKind.UNIVERSAL_1000, capacity=1000)
    session.add_all([bird, incubator])
    session.commit()

    draft = BatchDraft(
        name="Партия 1",
        bird_type_id=bird.id,
        volume=300,
        set_date=dt.date(2026, 3, 18),
        stages=[
            {
                "stage_type": "setter",
                "resource_kind": "incubator",
                "resource_id": incubator.id,
                "start_date": dt.date(2026, 3, 18),
                "end_date": dt.date(2026, 3, 25),
            },
            {
                "stage_type": "single",
                "resource_kind": "incubator",
                "resource_id": incubator.id,
                "start_date": dt.date(2026, 3, 26),
                "end_date": dt.date(2026, 4, 2),
            },
        ],
    )

    issues, _, _ = validate_batch_draft(session, draft)
    codes = {issue.code for issue in issues}
    assert "staged_loading" in codes
    assert "set_window" in codes
    assert "hatch_window" in codes


def test_preview_rejects_over_capacity(session):
    bird = BirdType(name="Перепел тест 1", cycle_days=17, allow_staged_loading=False, color="#df8e1d")
    incubator = Incubator(name="Малый тест 1", kind=IncubatorKind.UNIVERSAL_500, capacity=500)
    session.add_all([bird, incubator])
    session.commit()

    draft = BatchDraft(
        name="Перегруз",
        bird_type_id=bird.id,
        volume=900,
        set_date=dt.date(2026, 3, 16),
        stages=[
            {
                "stage_type": "single",
                "resource_kind": "incubator",
                "resource_id": incubator.id,
                "start_date": dt.date(2026, 3, 16),
                "end_date": dt.date(2026, 4, 1),
            }
        ],
    )

    issues, _, _ = validate_batch_draft(session, draft)
    assert any(issue.code == "capacity" and issue.level == "conflict" for issue in issues)
