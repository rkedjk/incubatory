import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from "@dnd-kit/core";

import type { OverviewStage, Resource } from "../types";

type TimelineBoardProps = {
  resources: Resource[];
  stages: OverviewStage[];
  dates: string[];
  onSelectStage: (stage: OverviewStage, anchor: DOMRect) => void;
  selectedStageId?: number;
  onStageMove: (stage: OverviewStage, resourceId: string, dayOffset: number) => void;
  zoom: number;
  onZoomChange: (next: number) => void;
};

type DraggableStageProps = {
  stage: OverviewStage;
  startIndex: number;
  width: number;
  selectedStageId?: number;
  onSelectStage: (stage: OverviewStage, anchor: DOMRect) => void;
};

type TimelineRowProps = {
  resource: Resource;
  dates: string[];
  stages: OverviewStage[];
  indexes: Map<string, number>;
  selectedStageId?: number;
  onSelectStage: (stage: OverviewStage, anchor: DOMRect) => void;
};

function dayIndexMap(dates: string[]) {
  const map = new Map<string, number>();
  dates.forEach((value, index) => map.set(value, index));
  return map;
}

function addDays(value: string, days: number) {
  const cursor = new Date(`${value}T00:00:00`);
  cursor.setDate(cursor.getDate() + days);
  return cursor.toISOString().slice(0, 10);
}

function clampZoom(next: number) {
  return Math.max(0.7, Math.min(1.8, Number(next.toFixed(2))));
}

function stageIssueClass(stage: OverviewStage) {
  if (stage.issues.some((issue) => issue.level === "conflict")) return "stageConflict";
  if (stage.issues.some((issue) => issue.level === "warning")) return "stageWarning";
  return "";
}

function DraggableStage({
  stage,
  startIndex,
  width,
  selectedStageId,
  onSelectStage
}: DraggableStageProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `stage:${stage.id}`,
    data: { stageId: stage.id }
  });

  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      key={stage.id}
      className={`stageBlock ${stageIssueClass(stage)} ${
        selectedStageId === stage.id ? "stageSelected" : ""
      }`}
      onClick={(event) => {
        event.stopPropagation();
        onSelectStage(stage, event.currentTarget.getBoundingClientRect());
      }}
      style={{
        backgroundColor: stage.color,
        left: `calc(${startIndex} * var(--day-width))`,
        width: `calc(${width} * var(--day-width) - 0.35rem)`,
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        opacity: isDragging ? 0.4 : 1
      }}
    >
      <span>{stage.bird_name}</span>
      <small>
        {stage.volume} шт. · {stage.batch_name}
      </small>
    </button>
  );
}

function TimelineRow({
  resource,
  dates,
  stages,
  indexes,
  selectedStageId,
  onSelectStage
}: TimelineRowProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `resource:${resource.id}`,
    data: { resourceId: resource.id }
  });

  return (
    <div className="timelineRow timelineGrid" style={{ ["--days-count" as string]: dates.length }}>
      <div className="resourceColumn">
        <strong>{resource.name}</strong>
        <span>{resource.parent_name ?? resource.kind}</span>
      </div>
      <div ref={setNodeRef} className={`timelineTrack ${isOver ? "timelineTrackOver" : ""}`}>
        {dates.map((date) => (
          <div key={`${resource.id}-${date}`} className="timelineCell" />
        ))}
        {stages.map((stage) => {
          const startIndex = indexes.get(stage.start_date) ?? 0;
          const endIndex = indexes.get(stage.end_date) ?? startIndex;
          return (
            <DraggableStage
              key={stage.id}
              stage={stage}
              startIndex={startIndex}
              width={endIndex - startIndex + 1}
              selectedStageId={selectedStageId}
              onSelectStage={onSelectStage}
            />
          );
        })}
      </div>
    </div>
  );
}

export function TimelineBoard({
  resources,
  stages,
  dates,
  onSelectStage,
  selectedStageId,
  onStageMove,
  zoom,
  onZoomChange
}: TimelineBoardProps) {
  const [activeStageId, setActiveStageId] = useState<number>();
  const indexes = useMemo(() => dayIndexMap(dates), [dates]);
  const stagesByResource = useMemo(
    () =>
      stages.reduce<Record<string, OverviewStage[]>>((acc, stage) => {
        acc[stage.resource_id] = acc[stage.resource_id] || [];
        acc[stage.resource_id].push(stage);
        return acc;
      }, {}),
    [stages]
  );
  const activeStage = stages.find((stage) => stage.id === activeStageId);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragStart = (event: DragStartEvent) => {
    const rawId = String(event.active.id).replace("stage:", "");
    setActiveStageId(Number(rawId));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!event.over || !activeStage) {
      setActiveStageId(undefined);
      return;
    }
    const overId = String(event.over.id);
    if (!overId.startsWith("resource:")) {
      setActiveStageId(undefined);
      return;
    }
    const resourceId = overId.replace("resource:", "");
    const dayOffset = Math.round(event.delta.x / (72 * zoom));
    if (resourceId !== activeStage.resource_id || dayOffset !== 0) {
      onStageMove(activeStage, resourceId, dayOffset);
    }
    setActiveStageId(undefined);
  };

  return (
    <section className="panel">
      <div className="panelHeader panelHeaderSplit">
        <div>
          <h2>Планировочная доска</h2>
          <p>Главный рабочий режим: обзор по ресурсам, перенос блоков и быстрые действия.</p>
        </div>
        <div className="zoomControls">
          <button className="secondaryButton" onClick={() => onZoomChange(clampZoom(zoom - 0.15))}>
            -
          </button>
          <div className="zoomValue">{Math.round(zoom * 100)}%</div>
          <button className="secondaryButton" onClick={() => onZoomChange(clampZoom(zoom + 0.15))}>
            +
          </button>
          <button className="secondaryButton" onClick={() => onZoomChange(1)}>
            Сброс
          </button>
        </div>
      </div>
      <div
        className="timeline"
        onWheel={(event) => {
          if (!(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          onZoomChange(clampZoom(zoom - event.deltaY * 0.001));
        }}
        style={{ ["--day-width" as string]: `${4.5 * zoom}rem` }}
      >
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveStageId(undefined)}
        >
          <div className="timelineHeader timelineGrid" style={{ ["--days-count" as string]: dates.length }}>
            <div className="resourceColumn">Инкубаторы и камеры</div>
            {dates.map((date) => {
              const day = new Date(`${date}T00:00:00`);
              const weekday = day.getDay();
              const isSupply = [1, 2].includes(weekday);
              const isHatch = [6, 0].includes(weekday);
              return (
                <div
                  key={date}
                  className={`timelineDay ${isSupply ? "timelineSupply" : ""} ${
                    isHatch ? "timelineHatch" : ""
                  }`}
                >
                  <span>{day.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" })}</span>
                </div>
              );
            })}
          </div>
          {resources.map((resource) => (
            <TimelineRow
              key={resource.id}
              resource={resource}
              dates={dates}
              stages={stagesByResource[resource.id] ?? []}
              indexes={indexes}
              selectedStageId={selectedStageId}
              onSelectStage={onSelectStage}
            />
          ))}
          <DragOverlay>
            {activeStage ? (
              <div className={`stageGhost ${stageIssueClass(activeStage)}`} style={{ backgroundColor: activeStage.color }}>
                <strong>{activeStage.bird_name}</strong>
                <span>
                  {addDays(activeStage.start_date, 0)} → {addDays(activeStage.end_date, 0)}
                </span>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </section>
  );
}
