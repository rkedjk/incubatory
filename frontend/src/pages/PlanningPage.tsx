import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createBatch,
  fetchBatch,
  fetchBirdTypes,
  fetchIncubators,
  fetchOverview,
  previewBatch,
  seedData,
  updateBatch
} from "../api";
import { BatchDrawer } from "../components/BatchDrawer";
import { ConfirmMoveDrawer } from "../components/ConfirmMoveDrawer";
import { StagePopover } from "../components/StagePopover";
import { TimelineBoard } from "../components/TimelineBoard";
import type { BatchDetails, BatchDraft, BatchPreview, DrawerState, DragMode, OverviewStage } from "../types";

type PlanningPageProps = {
  dragMode: DragMode;
  zoom: number;
  onZoomChange: (next: number) => void;
};

function buildDates(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  while (cursor <= end) {
    result.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

function nextMonday() {
  const cursor = new Date();
  const day = cursor.getDay();
  const delta = day === 0 ? 1 : (8 - day) % 7;
  cursor.setDate(cursor.getDate() + delta);
  return cursor.toISOString().slice(0, 10);
}

function addDays(value: string, days: number) {
  const cursor = new Date(`${value}T00:00:00`);
  cursor.setDate(cursor.getDate() + days);
  return cursor.toISOString().slice(0, 10);
}

function parseResourceId(resourceId: string) {
  const [resource_kind, rawId] = resourceId.split(":");
  return { resource_kind: resource_kind as "incubator" | "chamber", resource_id: Number(rawId) };
}

function defaultDraft(): BatchDraft {
  const setDate = nextMonday();
  return {
    name: "Новая партия",
    bird_type_id: 0,
    volume: 300,
    set_date: setDate,
    notes: "",
    stages: [
      {
        stage_type: "single",
        resource_kind: "incubator",
        resource_id: 0,
        start_date: setDate,
        end_date: addDays(setDate, 20)
      }
    ]
  };
}

function batchToDraft(batch: BatchDetails): BatchDraft {
  return {
    name: batch.name,
    bird_type_id: batch.bird_type_id,
    volume: batch.volume,
    set_date: batch.set_date,
    notes: batch.notes ?? "",
    stages: batch.stages.map((stage) => ({
      stage_type: stage.stage_type,
      resource_kind: stage.resource_kind,
      resource_id: stage.resource_id,
      start_date: stage.start_date,
      end_date: stage.end_date
    }))
  };
}

export function PlanningPage({ dragMode, zoom, onZoomChange }: PlanningPageProps) {
  const queryClient = useQueryClient();
  const [drawerState, setDrawerState] = useState<DrawerState>({ kind: "closed" });
  const [preview, setPreview] = useState<BatchPreview>();
  const [statusMessage, setStatusMessage] = useState("Демо-данные загружаются автоматически при старте API.");
  const [selectedStage, setSelectedStage] = useState<OverviewStage>();
  const [popoverAnchor, setPopoverAnchor] = useState<DOMRect>();

  const overviewQuery = useQuery({
    queryKey: ["overview"],
    queryFn: fetchOverview
  });
  const birdsQuery = useQuery({
    queryKey: ["birds"],
    queryFn: fetchBirdTypes
  });
  const incubatorsQuery = useQuery({
    queryKey: ["incubators"],
    queryFn: fetchIncubators
  });
  const editBatchQuery = useQuery({
    queryKey: ["batch", drawerState.kind === "edit" ? drawerState.batchId : null],
    queryFn: () => fetchBatch((drawerState as Extract<DrawerState, { kind: "edit" }>).batchId),
    enabled: drawerState.kind === "edit"
  });

  useEffect(() => {
    setPreview(undefined);
  }, [drawerState]);

  const seedMutation = useMutation({
    mutationFn: seedData,
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setStatusMessage("Демо-данные пересозданы.");
    }
  });
  const previewMutation = useMutation({
    mutationFn: previewBatch,
    onSuccess: (data) => {
      setPreview(data);
      setStatusMessage(data.can_save ? "Партия может быть сохранена." : "Есть конфликты или предупреждения.");
    }
  });
  const createMutation = useMutation({
    mutationFn: createBatch,
    onSuccess: async () => {
      setPreview(undefined);
      setDrawerState({ kind: "closed" });
      setStatusMessage("Партия сохранена.");
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["season-overview"] });
    },
    onError: () => {
      setStatusMessage("Сохранение не выполнено. Проверьте предпросмотр.");
    }
  });
  const updateMutation = useMutation({
    mutationFn: ({ batchId, payload }: { batchId: number; payload: BatchDraft }) => updateBatch(batchId, payload),
    onSuccess: async () => {
      setPreview(undefined);
      setDrawerState({ kind: "closed" });
      setStatusMessage("Партия обновлена.");
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["season-overview"] });
    },
    onError: () => {
      setStatusMessage("Обновление не выполнено. Проверьте перенос и предпросмотр.");
    }
  });

  const dates = useMemo(() => {
    if (!overviewQuery.data) return [];
    return buildDates(overviewQuery.data.start_date, overviewQuery.data.end_date);
  }, [overviewQuery.data]);

  const currentDraft = useMemo(() => {
    if (drawerState.kind === "create") return defaultDraft();
    if (drawerState.kind === "confirm-move") return drawerState.payload;
    if (drawerState.kind === "edit" && editBatchQuery.data) return batchToDraft(editBatchQuery.data);
    return defaultDraft();
  }, [drawerState, editBatchQuery.data]);

  const editableStageIndex = useMemo(() => {
    if (drawerState.kind !== "edit" || !editBatchQuery.data) return 0;
    return Math.max(
      0,
      editBatchQuery.data.stages.findIndex((stage) => stage.id === drawerState.stageId)
    );
  }, [drawerState, editBatchQuery.data]);

  if (overviewQuery.isLoading || birdsQuery.isLoading || incubatorsQuery.isLoading) {
    return <div className="panel loadingPanel">Загрузка планировщика…</div>;
  }

  if (overviewQuery.isError || birdsQuery.isError || incubatorsQuery.isError) {
    return <div className="panel loadingPanel">Не удалось загрузить данные приложения.</div>;
  }

  const overview = overviewQuery.data;
  const birds = birdsQuery.data ?? [];
  const incubators = incubatorsQuery.data ?? [];

  if (!overview) {
    return <div className="panel loadingPanel">Не удалось подготовить обзор сезона.</div>;
  }

  const handleSelectStage = (stage: OverviewStage, anchor: DOMRect) => {
    setSelectedStage(stage);
    setPopoverAnchor(anchor);
  };

  const handleMoveStage = async (stage: OverviewStage, resourceId: string, dayOffset: number) => {
    const batch = await queryClient.fetchQuery({
      queryKey: ["batch", stage.batch_id],
      queryFn: () => fetchBatch(stage.batch_id)
    });
    const draft = batchToDraft(batch);
    const targetIndex = draft.stages.findIndex(
      (_, index) => batch.stages[index]?.id === stage.id
    );
    const stageIndex = targetIndex >= 0 ? targetIndex : 0;
    const resource = parseResourceId(resourceId);
    draft.stages[stageIndex] = {
      ...draft.stages[stageIndex],
      resource_kind: resource.resource_kind,
      resource_id: resource.resource_id,
      start_date: addDays(stage.start_date, dayOffset),
      end_date: addDays(stage.end_date, dayOffset)
    };
    draft.set_date = draft.stages[0]?.start_date ?? draft.set_date;

    if (dragMode === "confirm") {
      setDrawerState({
        kind: "confirm-move",
        batchId: stage.batch_id,
        title: `Подтвердить перенос: ${stage.batch_name}`,
        payload: draft
      });
      return;
    }

    previewMutation.mutate(draft, {
      onSuccess: (nextPreview) => {
        setPreview(nextPreview);
        if (nextPreview.can_save) {
          updateMutation.mutate({ batchId: stage.batch_id, payload: draft });
        } else {
          setStatusMessage("Перенос создал конфликт. Изменение не сохранено.");
        }
      }
    });
  };

  return (
    <>
      <header className="hero">
        <div>
          <p className="eyebrow">Система планирования инкубатория</p>
          <h1>Сезонная доска загрузки</h1>
          <p className="lead">Timeline стал главным рабочим экраном: переносите партии, правьте и быстро ищите окна.</p>
        </div>
        <div className="heroActions">
          <button className="primaryButton" onClick={() => setDrawerState({ kind: "create" })}>
            Новая партия
          </button>
          <button className="secondaryButton" onClick={() => seedMutation.mutate()}>
            Пересоздать демо-данные
          </button>
          <div className="statusPill">{statusMessage}</div>
        </div>
      </header>

      <main className="pageStack">
        <TimelineBoard
          resources={overview.resources}
          stages={overview.stages}
          dates={dates}
          onSelectStage={handleSelectStage}
          selectedStageId={selectedStage?.id}
          onStageMove={handleMoveStage}
          zoom={zoom}
          onZoomChange={onZoomChange}
        />
      </main>

      <StagePopover
        stage={selectedStage}
        anchor={popoverAnchor}
        onClose={() => {
          setSelectedStage(undefined);
          setPopoverAnchor(undefined);
        }}
        onEdit={(stage) => {
          setDrawerState({
            kind: "edit",
            batchId: stage.batch_id,
            stageId: stage.id,
            title: `Редактировать: ${stage.batch_name}`
          });
        }}
      />

      <BatchDrawer
        open={drawerState.kind === "create" || drawerState.kind === "edit"}
        title={drawerState.kind === "create" ? "Новая партия" : drawerState.kind === "edit" ? drawerState.title : ""}
        birds={birds}
        incubators={incubators}
        initialDraft={currentDraft}
        editableStageIndex={editableStageIndex}
        preview={preview}
        submitLabel={drawerState.kind === "edit" ? "Сохранить изменения" : "Сохранить"}
        onClose={() => setDrawerState({ kind: "closed" })}
        onPreview={(payload) => previewMutation.mutate(payload)}
        onSubmit={(payload) => {
          if (drawerState.kind === "edit") {
            updateMutation.mutate({ batchId: drawerState.batchId, payload });
            return;
          }
          createMutation.mutate(payload);
        }}
      />

      {drawerState.kind === "confirm-move" ? (
        <ConfirmMoveDrawer
          open
          title={drawerState.title}
          payload={drawerState.payload}
          onClose={() => setDrawerState({ kind: "closed" })}
          onPreview={() => previewMutation.mutate(drawerState.payload)}
          onApply={() => updateMutation.mutate({ batchId: drawerState.batchId, payload: drawerState.payload })}
          canApply={preview?.can_save ?? false}
        />
      ) : null}
    </>
  );
}
