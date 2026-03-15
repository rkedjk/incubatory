import type {
  BatchDetails,
  BatchDraft,
  BatchPreview,
  BirdType,
  Incubator,
  OverviewResponse,
  SeasonOverviewResponse
} from "./types";

const defaultHeaders = {
  "Content-Type": "application/json"
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Ошибка запроса ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchOverview(): Promise<OverviewResponse> {
  return request("/api/overview");
}

export function fetchSeasonOverview(): Promise<SeasonOverviewResponse> {
  return request("/api/season-overview");
}

export function fetchBirdTypes(): Promise<BirdType[]> {
  return request("/api/bird-types");
}

export function fetchIncubators(): Promise<Incubator[]> {
  return request("/api/incubators");
}

export function fetchBatch(batchId: number): Promise<BatchDetails> {
  return request(`/api/batches/${batchId}`);
}

export function seedData(): Promise<void> {
  return fetch("/api/seed", { method: "POST" }).then(() => undefined);
}

export function previewBatch(payload: BatchDraft): Promise<BatchPreview> {
  return request("/api/batches/preview", {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify(payload)
  });
}

export function createBatch(payload: BatchDraft): Promise<BatchDetails> {
  return request("/api/batches", {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify(payload)
  });
}

export function updateBatch(batchId: number, payload: BatchDraft): Promise<BatchDetails> {
  return request(`/api/batches/${batchId}`, {
    method: "PUT",
    headers: defaultHeaders,
    body: JSON.stringify(payload)
  });
}
