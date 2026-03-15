export type Issue = {
  level: "conflict" | "warning";
  code: string;
  message: string;
  stage_index?: number | null;
};

export type Resource = {
  id: string;
  name: string;
  kind: string;
  capacity: number;
  parent_name?: string | null;
};

export type OverviewStage = {
  id: number;
  batch_id: number;
  batch_name: string;
  bird_name: string;
  color: string;
  resource_id: string;
  start_date: string;
  end_date: string;
  volume: number;
  stage_type: "setter" | "hatcher" | "single";
  issues: Issue[];
};

export type HeatmapCell = {
  resource_id: string;
  date: string;
  load_ratio: number;
  has_conflict: boolean;
  has_warning: boolean;
};

export type OverviewResponse = {
  start_date: string;
  end_date: string;
  resources: Resource[];
  stages: OverviewStage[];
  heatmap: HeatmapCell[];
};

export type BirdType = {
  id: number;
  name: string;
  cycle_days: number;
  allow_staged_loading: boolean;
  color: string;
};

export type Incubator = {
  id: number;
  name: string;
  kind: string;
  capacity: number;
  chambers: {
    id: number;
    name: string;
    role: "setter" | "hatcher";
    capacity: number;
    position: number;
  }[];
};

export type StageDraft = {
  stage_type: "setter" | "hatcher" | "single";
  resource_kind: "incubator" | "chamber";
  resource_id: number;
  start_date: string;
  end_date: string;
};

export type BatchDraft = {
  name: string;
  bird_type_id: number;
  volume: number;
  set_date: string;
  notes?: string;
  stages: StageDraft[];
};

export type StagePreview = StageDraft & {
  id?: number | null;
  resource_name: string;
};

export type BatchPreview = {
  can_save: boolean;
  hatch_date: string;
  issues: Issue[];
  stages: StagePreview[];
};

export type BatchDetails = {
  id: number;
  name: string;
  bird_type_id: number;
  volume: number;
  set_date: string;
  hatch_date: string;
  status: "planned" | "cancelled";
  notes?: string | null;
  bird_type: BirdType;
  stages: StagePreview[];
  issues: Issue[];
};

export type SeasonHeatmapPoint = {
  date: string;
  load: number;
  issues: number;
};

export type SeasonResource = {
  id: string;
  name: string;
  incubatorType: string;
  capacity: number;
  chamberKind?: string | null;
  parentName?: string | null;
};

export type SeasonIssue = {
  id: string;
  severity: "conflict" | "warning";
  message: string;
  batchId: string;
  resourceId: string;
};

export type SeasonBatchStage = {
  id: string;
  batchId: string;
  resourceId: string;
  resourceName: string;
  stageLabel: string;
  birdType: string;
  birdColor: string;
  quantity: number;
  startDate: string;
  endDate: string;
  issues: SeasonIssue[];
};

export type SeasonBatch = {
  id: string;
  birdType: string;
  quantity: number;
  setDate: string;
  hatchDate: string;
  status: string;
  notes?: string | null;
  stages: SeasonBatchStage[];
  issues: SeasonIssue[];
};

export type SeasonOverviewResponse = {
  seasonLabel: string;
  dateRange: {
    start: string;
    end: string;
  };
  resources: SeasonResource[];
  heatmap: SeasonHeatmapPoint[];
  batches: SeasonBatch[];
  issues: SeasonIssue[];
};

export type DragMode = "immediate" | "confirm";

export type DrawerState =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "edit"; batchId: number; stageId: number; title: string }
  | { kind: "confirm-move"; batchId: number; title: string; payload: BatchDraft };
