import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import App from "./App";
import { HeatmapPage } from "./pages/HeatmapPage";
import { PlanningPage } from "./pages/PlanningPage";
import { SettingsPage } from "./pages/SettingsPage";
import "./styles/theme.css";
import type { DragMode } from "./types";

const queryClient = new QueryClient();

function usePersistentState<T>(key: string, initialValue: T) {
  const [value, setValue] = React.useState<T>(() => {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : initialValue;
  });

  React.useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}

function Root() {
  const [dragMode, setDragMode] = usePersistentState<DragMode>("planner.dragMode", "confirm");
  const [zoom, setZoom] = usePersistentState<number>("planner.zoom", 1);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<PlanningPage dragMode={dragMode} zoom={zoom} onZoomChange={setZoom} />} />
          <Route path="heatmap" element={<HeatmapPage />} />
          <Route path="settings" element={<SettingsPage dragMode={dragMode} onDragModeChange={setDragMode} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <Root />
    </QueryClientProvider>
  </React.StrictMode>
);
