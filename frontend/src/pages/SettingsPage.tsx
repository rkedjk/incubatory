import type { DragMode } from "../types";

type SettingsPageProps = {
  dragMode: DragMode;
  onDragModeChange: (mode: DragMode) => void;
};

export function SettingsPage({ dragMode, onDragModeChange }: SettingsPageProps) {
  return (
    <main className="pageStack">
      <section className="panel settingsPanel">
        <div className="panelHeader">
          <h2>Настройки доски</h2>
          <p>Здесь живут режимы взаимодействия с timeline, включая правила drag-and-drop.</p>
        </div>
        <div className="detailsCard">
          <h3>Режим переноса блоков</h3>
          <div className="settingsOptions">
            <label className={`settingsOption ${dragMode === "immediate" ? "settingsOptionActive" : ""}`}>
              <input
                type="radio"
                name="dragMode"
                checked={dragMode === "immediate"}
                onChange={() => onDragModeChange("immediate")}
              />
              <span>
                <strong>Сохранять сразу</strong>
                <small>После перетаскивания сразу выполнять обновление партии, если нет конфликта.</small>
              </span>
            </label>
            <label className={`settingsOption ${dragMode === "confirm" ? "settingsOptionActive" : ""}`}>
              <input
                type="radio"
                name="dragMode"
                checked={dragMode === "confirm"}
                onChange={() => onDragModeChange("confirm")}
              />
              <span>
                <strong>Подтверждать перенос</strong>
                <small>После drag-and-drop открывать правый drawer с подтверждением и preview.</small>
              </span>
            </label>
          </div>
        </div>
      </section>
    </main>
  );
}
