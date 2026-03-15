import { useEffect, useMemo, useState } from "react";

import type { BatchDraft, BatchPreview, BirdType, Incubator, StageDraft } from "../types";

type BatchDrawerProps = {
  open: boolean;
  title: string;
  birds: BirdType[];
  incubators: Incubator[];
  initialDraft: BatchDraft;
  editableStageIndex?: number;
  preview?: BatchPreview;
  submitLabel: string;
  onClose: () => void;
  onPreview: (payload: BatchDraft) => void;
  onSubmit: (payload: BatchDraft) => void;
};

type PlannerFormState = {
  name: string;
  bird_type_id: number;
  volume: number;
  set_date: string;
  stage_type: "single" | "setter" | "hatcher";
  resource_key: string;
  end_date: string;
  notes: string;
};

function stageToResourceKey(stage?: StageDraft) {
  if (!stage) return "";
  return `${stage.resource_kind}:${stage.resource_id}`;
}

function buildFormState(draft: BatchDraft, editableStageIndex: number): PlannerFormState {
  const stage = draft.stages[editableStageIndex];
  return {
    name: draft.name,
    bird_type_id: draft.bird_type_id,
    volume: draft.volume,
    set_date: stage?.start_date ?? draft.set_date,
    stage_type: stage?.stage_type ?? "single",
    resource_key: stageToResourceKey(stage),
    end_date: stage?.end_date ?? draft.set_date,
    notes: draft.notes ?? ""
  };
}

function buildPayload(
  form: PlannerFormState,
  baseDraft: BatchDraft,
  editableStageIndex: number
): BatchDraft {
  const resourceKind = form.resource_key.startsWith("chamber") ? "chamber" : "incubator";
  const nextStages = [...baseDraft.stages];
  const editableStage: StageDraft = {
    stage_type: form.stage_type,
    resource_kind: resourceKind,
    resource_id: Number(form.resource_key.split(":")[1]),
    start_date: form.set_date,
    end_date: form.end_date
  };

  if (nextStages[editableStageIndex]) {
    nextStages[editableStageIndex] = editableStage;
  } else {
    nextStages.push(editableStage);
  }

  return {
    name: form.name,
    bird_type_id: Number(form.bird_type_id),
    volume: Number(form.volume),
    set_date: form.set_date,
    notes: form.notes,
    stages: nextStages
  };
}

export function BatchDrawer({
  open,
  title,
  birds,
  incubators,
  initialDraft,
  editableStageIndex = 0,
  preview,
  submitLabel,
  onClose,
  onPreview,
  onSubmit
}: BatchDrawerProps) {
  const [baseDraft, setBaseDraft] = useState(initialDraft);
  const [form, setForm] = useState(() => buildFormState(initialDraft, editableStageIndex));

  useEffect(() => {
    setBaseDraft(initialDraft);
    setForm(buildFormState(initialDraft, editableStageIndex));
  }, [editableStageIndex, initialDraft, open]);

  const resourceOptions = useMemo(
    () =>
      incubators.flatMap((incubator) => {
        if (!incubator.chambers.length) {
          return [
            {
              key: `incubator:${incubator.id}`,
              label: incubator.name
            }
          ];
        }
        return incubator.chambers.map((chamber) => ({
          key: `chamber:${chamber.id}`,
          label: `${incubator.name} / ${chamber.name}`
        }));
      }),
    [incubators]
  );

  const submitPayload = buildPayload(form, baseDraft, editableStageIndex);

  return (
    <div className={`drawerBackdrop ${open ? "drawerOpen" : ""}`} aria-hidden={!open}>
      <aside className="drawerPanel">
        <div className="panelHeader panelHeaderSplit">
          <div>
            <h2>{title}</h2>
            <p>Правая панель для создания, правки и проверки партии.</p>
          </div>
          <button className="secondaryButton" onClick={onClose}>
            Закрыть
          </button>
        </div>
        <div className="formGrid">
          <label>
            Название
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label>
            Вид птицы
            <select
              value={form.bird_type_id}
              onChange={(event) => setForm({ ...form, bird_type_id: Number(event.target.value) })}
            >
              <option value={0}>Выберите вид</option>
              {birds.map((bird) => (
                <option key={bird.id} value={bird.id}>
                  {bird.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Объём
            <input
              type="number"
              min={1}
              value={form.volume}
              onChange={(event) => setForm({ ...form, volume: Number(event.target.value) })}
            />
          </label>
          <label>
            Дата закладки
            <input
              type="date"
              value={form.set_date}
              onChange={(event) => setForm({ ...form, set_date: event.target.value })}
            />
          </label>
          <label>
            Дата завершения
            <input
              type="date"
              value={form.end_date}
              onChange={(event) => setForm({ ...form, end_date: event.target.value })}
            />
          </label>
          <label>
            Этап
            <select
              value={form.stage_type}
              onChange={(event) =>
                setForm({ ...form, stage_type: event.target.value as "single" | "setter" | "hatcher" })
              }
            >
              <option value="single">Один этап</option>
              <option value="setter">Предварительный этап</option>
              <option value="hatcher">Выводной этап</option>
            </select>
          </label>
          <label>
            Ресурс
            <select
              value={form.resource_key}
              onChange={(event) => setForm({ ...form, resource_key: event.target.value })}
            >
              <option value="">Выберите ресурс</option>
              {resourceOptions.map((resource) => (
                <option key={resource.key} value={resource.key}>
                  {resource.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Комментарий
            <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </label>
        </div>
        <div className="buttonRow stickyActions">
          <button className="primaryButton" onClick={() => onPreview(submitPayload)}>
            Проверить
          </button>
          <button className="secondaryButton" disabled={!preview?.can_save} onClick={() => onSubmit(submitPayload)}>
            {submitLabel}
          </button>
        </div>
        <div className="detailsCard">
          <h3>Предпросмотр</h3>
          {preview ? (
            <>
              <p>Ожидаемый вывод: {preview.hatch_date}</p>
              <div className="issueList">
                {preview.issues.length ? (
                  preview.issues.map((issue) => (
                    <div key={`${issue.code}-${issue.message}`} className={`issueBadge ${issue.level}`}>
                      {issue.message}
                    </div>
                  ))
                ) : (
                  <div className="issueBadge ok">План проходит без замечаний</div>
                )}
              </div>
            </>
          ) : (
            <p className="muted">Нажмите «Проверить», чтобы получить предупреждения и конфликты.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
