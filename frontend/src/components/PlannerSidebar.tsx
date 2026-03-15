import { useMemo, useState } from "react";

import type { BatchPreview, BirdType, Incubator, OverviewStage, StageDraft } from "../types";

type PlannerSidebarProps = {
  birds: BirdType[];
  incubators: Incubator[];
  preview?: BatchPreview;
  selectedStage?: OverviewStage;
  onPreview: (payload: {
    name: string;
    bird_type_id: number;
    volume: number;
    set_date: string;
    notes?: string;
    stages: StageDraft[];
  }) => void;
  onCreate: (payload: {
    name: string;
    bird_type_id: number;
    volume: number;
    set_date: string;
    notes?: string;
    stages: StageDraft[];
  }) => void;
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

const defaultForm: PlannerFormState = {
  name: "Новая партия",
  bird_type_id: 0,
  volume: 300,
  set_date: "2026-03-17",
  stage_type: "single" as const,
  resource_key: "",
  end_date: "2026-04-06",
  notes: ""
};

export function PlannerSidebar({
  birds,
  incubators,
  preview,
  selectedStage,
  onPreview,
  onCreate
}: PlannerSidebarProps) {
  const [form, setForm] = useState(defaultForm);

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

  const submitPayload = (() => {
    const resourceKind: "incubator" | "chamber" = form.resource_key.startsWith("chamber")
      ? "chamber"
      : "incubator";
    const stages: StageDraft[] = form.resource_key
      ? [
          {
            stage_type: form.stage_type,
            resource_kind: resourceKind,
            resource_id: Number(form.resource_key.split(":")[1]),
            start_date: form.set_date,
            end_date: form.end_date
          }
        ]
      : [];

    return {
      name: form.name,
      bird_type_id: Number(form.bird_type_id),
      volume: Number(form.volume),
      set_date: form.set_date,
      notes: form.notes,
      stages
    };
  })();

  return (
    <aside className="sidebar">
      <section className="panel">
        <div className="panelHeader">
          <h2>Детали и действия</h2>
          <p>Выберите блок на доске или создайте новую партию с предпросмотром.</p>
        </div>
        {selectedStage ? (
          <div className="detailsCard">
            <h3>{selectedStage.batch_name}</h3>
            <p>
              {selectedStage.bird_name} · {selectedStage.volume} шт.
            </p>
            <p>
              {selectedStage.start_date} → {selectedStage.end_date}
            </p>
            <div className="issueList">
              {selectedStage.issues.length ? (
                selectedStage.issues.map((issue) => (
                  <div key={`${issue.code}-${issue.message}`} className={`issueBadge ${issue.level}`}>
                    {issue.message}
                  </div>
                ))
              ) : (
                <div className="issueBadge ok">Без конфликтов и предупреждений</div>
              )}
            </div>
          </div>
        ) : (
          <div className="detailsCard muted">Выберите блок на таймлайне, чтобы посмотреть детали.</div>
        )}
      </section>
      <section className="panel">
        <div className="panelHeader">
          <h2>Новая партия</h2>
          <p>Минимальная форма MVP: один этап с живым preview.</p>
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
        <div className="buttonRow">
          <button className="primaryButton" onClick={() => onPreview(submitPayload)}>
            Проверить
          </button>
          <button
            className="secondaryButton"
            disabled={!preview?.can_save}
            onClick={() => onCreate(submitPayload)}
          >
            Сохранить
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
      </section>
    </aside>
  );
}
