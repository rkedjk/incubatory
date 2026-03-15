import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from incubatory.models import BatchStatus, ChamberRole, IncubatorKind, StageType


class ChamberRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incubator_id: int
    name: str
    role: ChamberRole
    capacity: int
    position: int


class IncubatorCreate(BaseModel):
    name: str
    kind: IncubatorKind
    capacity: int = Field(gt=0)
    notes: str | None = None


class ChamberCreate(BaseModel):
    name: str
    role: ChamberRole
    capacity: int = Field(gt=0)
    position: int = 0


class IncubatorRead(IncubatorCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chambers: list[ChamberRead] = []


class BirdTypeCreate(BaseModel):
    name: str
    cycle_days: int = Field(gt=0)
    allow_staged_loading: bool = False
    color: str


class BirdTypeRead(BirdTypeCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int


class StageDraft(BaseModel):
    stage_type: StageType
    resource_kind: Literal["incubator", "chamber"]
    resource_id: int
    start_date: dt.date
    end_date: dt.date


class BatchDraft(BaseModel):
    name: str
    bird_type_id: int
    volume: int = Field(gt=0)
    set_date: dt.date
    notes: str | None = None
    stages: list[StageDraft]


class BatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    bird_type_id: int
    volume: int
    set_date: dt.date
    hatch_date: dt.date
    status: BatchStatus
    notes: str | None = None


class IssueRead(BaseModel):
    level: Literal["conflict", "warning"]
    code: str
    message: str
    stage_index: int | None = None


class StagePreview(BaseModel):
    id: int | None = None
    stage_type: StageType
    resource_kind: Literal["incubator", "chamber"]
    resource_id: int
    start_date: dt.date
    end_date: dt.date
    resource_name: str


class BatchPreviewResponse(BaseModel):
    can_save: bool
    hatch_date: dt.date
    issues: list[IssueRead]
    stages: list[StagePreview]


class BatchDetailsRead(BatchRead):
    bird_type: BirdTypeRead
    stages: list[StagePreview]
    issues: list[IssueRead]


class DowntimeCreate(BaseModel):
    incubator_id: int | None = None
    chamber_id: int | None = None
    reason: str
    start_date: dt.date
    end_date: dt.date


class DowntimeRead(DowntimeCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int


class ResourceOverview(BaseModel):
    id: str
    name: str
    kind: str
    capacity: int
    parent_name: str | None = None


class OverviewStage(BaseModel):
    id: int
    batch_id: int
    batch_name: str
    bird_name: str
    color: str
    resource_id: str
    start_date: dt.date
    end_date: dt.date
    volume: int
    stage_type: StageType
    issues: list[IssueRead]


class HeatmapCell(BaseModel):
    resource_id: str
    date: dt.date
    load_ratio: float
    has_conflict: bool
    has_warning: bool


class OverviewResponse(BaseModel):
    start_date: dt.date
    end_date: dt.date
    resources: list[ResourceOverview]
    stages: list[OverviewStage]
    heatmap: list[HeatmapCell]
