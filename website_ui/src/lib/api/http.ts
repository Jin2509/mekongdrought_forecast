// Client gọi FastAPI (roadmap E2).
import type { Api } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL;

async function get<T>(path: string, params: object = {}): Promise<T> {
  const entries = Object.entries(params).filter(([, v]) => v !== null && v !== undefined);
  const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${BASE}${path}?${qs}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export const httpApi: Api = {
  getForecast: (p) => get("/forecast", p),
  getHistory: (p) => get("/history", p),
  getSalinityRisk: (p) => get("/salinity-risk", p),
  getExplain: (p) => get("/explain", p),
  getMetrics: () => get("/metrics"),
  getRecommendations: (p) => get("/recommendations", p),
  chat: async (body) => {
    const res = await fetch(`${BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`/chat: HTTP ${res.status}`);
    return res.json();
  },
};
