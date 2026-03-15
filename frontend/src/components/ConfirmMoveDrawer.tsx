import type { BatchDraft } from "../types";

type ConfirmMoveDrawerProps = {
  open: boolean;
  title: string;
  payload: BatchDraft;
  onClose: () => void;
  onPreview: () => void;
  onApply: () => void;
  canApply: boolean;
};

export function ConfirmMoveDrawer({
  open,
  title,
  payload,
  onClose,
  onPreview,
  onApply,
  canApply
}: ConfirmMoveDrawerProps) {
  const stage = payload.stages[0];

  return (
    <div className={`drawerBackdrop ${open ? "drawerOpen" : ""}`} aria-hidden={!open}>
      <aside className="drawerPanel">
        <div className="panelHeader panelHeaderSplit">
          <div>
            <h2>{title}</h2>
            <p>Подтвердите перенос блока после drag-and-drop.</p>
          </div>
          <button className="secondaryButton" onClick={onClose}>
            Закрыть
          </button>
        </div>
        <div className="detailsCard confirmGrid">
          <div>
            <strong>Партия</strong>
            <p>{payload.name}</p>
          </div>
          <div>
            <strong>Объём</strong>
            <p>{payload.volume} шт.</p>
          </div>
          <div>
            <strong>Дата закладки</strong>
            <p>{payload.set_date}</p>
          </div>
          <div>
            <strong>Новый интервал</strong>
            <p>
              {stage?.start_date} → {stage?.end_date}
            </p>
          </div>
        </div>
        <div className="buttonRow stickyActions">
          <button className="primaryButton" onClick={onPreview}>
            Проверить перенос
          </button>
          <button className="secondaryButton" disabled={!canApply} onClick={onApply}>
            Подтвердить перенос
          </button>
        </div>
      </aside>
    </div>
  );
}
