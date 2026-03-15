import type { OverviewStage } from "../types";

type StagePopoverProps = {
  stage?: OverviewStage;
  anchor?: DOMRect;
  onClose: () => void;
  onEdit: (stage: OverviewStage) => void;
};

export function StagePopover({ stage, anchor, onClose, onEdit }: StagePopoverProps) {
  if (!stage || !anchor) return null;

  return (
    <div className="popoverLayer" onClick={onClose}>
      <div
        className="stagePopover"
        style={{
          top: Math.min(anchor.bottom + 10, window.innerHeight - 260),
          left: Math.min(anchor.left, window.innerWidth - 340)
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="panelHeader">
          <h3>{stage.batch_name}</h3>
          <p>
            {stage.bird_name} · {stage.volume} шт.
          </p>
        </div>
        <div className="detailsCard">
          <p>
            {stage.start_date} → {stage.end_date}
          </p>
          <div className="issueList">
            {stage.issues.length ? (
              stage.issues.map((issue) => (
                <div key={`${issue.code}-${issue.message}`} className={`issueBadge ${issue.level}`}>
                  {issue.message}
                </div>
              ))
            ) : (
              <div className="issueBadge ok">Без конфликтов и предупреждений</div>
            )}
          </div>
        </div>
        <div className="buttonRow">
          <button className="primaryButton" onClick={() => onEdit(stage)}>
            Редактировать
          </button>
          <button className="secondaryButton" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
