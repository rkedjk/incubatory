import { Fragment } from "react";

import type { HeatmapCell, Resource } from "../types";

type HeatmapProps = {
  resources: Resource[];
  cells: HeatmapCell[];
  dates: string[];
};

const levelClass = (cell?: HeatmapCell) => {
  if (!cell) return "heatmapCell heatmapEmpty";
  if (cell.has_conflict) return "heatmapCell heatmapConflict";
  if (cell.has_warning) return "heatmapCell heatmapWarning";
  if (cell.load_ratio > 0.8) return "heatmapCell heatmapHigh";
  if (cell.load_ratio > 0.4) return "heatmapCell heatmapMedium";
  if (cell.load_ratio > 0) return "heatmapCell heatmapLow";
  return "heatmapCell heatmapEmpty";
};

export function Heatmap({ resources, cells, dates }: HeatmapProps) {
  const lookup = new Map(cells.map((cell) => [`${cell.resource_id}:${cell.date}`, cell]));

  return (
    <section className="panel">
      <div className="panelHeader">
        <h2>Тепловая карта сезона</h2>
        <p>Показывает плотность загрузки и проблемные зоны по дням.</p>
      </div>
      <div className="heatmapGrid">
        <div className="heatmapCorner">Ресурс</div>
        {dates.map((date) => (
          <div key={date} className="heatmapDate">
            {new Date(date).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" })}
          </div>
        ))}
        {resources.map((resource) => (
          <Fragment key={resource.id}>
            <div key={`${resource.id}-label`} className="heatmapLabel">
              <strong>{resource.name}</strong>
              {resource.parent_name ? <span>{resource.parent_name}</span> : null}
            </div>
            {dates.map((date) => {
              const cell = lookup.get(`${resource.id}:${date}`);
              return (
                <div
                  key={`${resource.id}-${date}`}
                  className={levelClass(cell)}
                  title={`${resource.name}, ${date}`}
                />
              );
            })}
          </Fragment>
        ))}
      </div>
    </section>
  );
}
