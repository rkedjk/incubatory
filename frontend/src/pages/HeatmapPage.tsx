import { useQuery } from "@tanstack/react-query";

import { fetchSeasonOverview } from "../api";

function levelClass(load: number, issues: number) {
  if (issues > 1) return "seasonCell seasonConflict";
  if (issues > 0) return "seasonCell seasonWarning";
  if (load > 0.8) return "seasonCell seasonHigh";
  if (load > 0.4) return "seasonCell seasonMedium";
  if (load > 0) return "seasonCell seasonLow";
  return "seasonCell seasonEmpty";
}

export function HeatmapPage() {
  const seasonOverviewQuery = useQuery({
    queryKey: ["season-overview"],
    queryFn: fetchSeasonOverview
  });

  if (seasonOverviewQuery.isLoading) {
    return <div className="panel loadingPanel">Загрузка сезонной heatmap…</div>;
  }

  if (seasonOverviewQuery.isError || !seasonOverviewQuery.data) {
    return <div className="panel loadingPanel">Не удалось загрузить сезонный обзор.</div>;
  }

  const overview = seasonOverviewQuery.data;

  return (
    <main className="pageStack">
      <section className="panel">
        <div className="panelHeader">
          <h2>Heatmap сезона</h2>
          <p>{overview.seasonLabel}. Отдельная обзорная страница вместо перегруженной ресурсной таблицы.</p>
        </div>
        <div className="seasonHeatmapPanel">
          <div className="seasonHeatmapGrid">
            {overview.heatmap.map((point) => (
              <article key={point.date} className={levelClass(point.load, point.issues)}>
                <strong>{new Date(`${point.date}T00:00:00`).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" })}</strong>
                <span>Загрузка: {Math.round(point.load * 100)}%</span>
                <span>Проблемы: {point.issues}</span>
              </article>
            ))}
          </div>
          <aside className="seasonSidebar">
            <div className="detailsCard">
              <h3>Ресурсы</h3>
              <div className="seasonList">
                {overview.resources.map((resource) => (
                  <div key={resource.id} className="seasonListItem">
                    <strong>{resource.name}</strong>
                    <span>{resource.parentName ?? resource.incubatorType}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="detailsCard">
              <h3>Проблемные партии</h3>
              <div className="seasonList">
                {overview.batches
                  .filter((batch) => batch.issues.length)
                  .slice(0, 8)
                  .map((batch) => (
                    <div key={batch.id} className="seasonListItem">
                      <strong>{batch.birdType}</strong>
                      <span>
                        {batch.setDate} → {batch.hatchDate}
                      </span>
                    </div>
                  ))}
                {!overview.batches.some((batch) => batch.issues.length) ? (
                  <p className="muted">Сейчас нет партий с замечаниями.</p>
                ) : null}
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
