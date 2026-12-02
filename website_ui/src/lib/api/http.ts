import type { Api } from "./types";

/** Backend base URL, inlined at build time. Fails loudly instead of requesting `undefined/...`. */
function baseUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
  return base;
}

/**
 * Error for a non-2xx response. The backend puts user-facing Vietnamese text in `detail` (unknown month,
 * rate limit), so that text becomes the message when present.
 */
async function responseError(path: string, res: Response): Promise<Error> {
  const body: unknown = await res.json().catch(() => undefined);
  const detail = typeof body === "object" && body !== null && "detail" in body ? body.detail : undefined;
  return new Error(typeof detail === "string" ? detail : `${path}: HTTP ${res.status}`);
}

/** GET request with the non-empty params as query string; throws on a non-2xx status. */
async function get<T>(path: string, params: object = {}): Promise<T> {
  const entries = Object.entries(params).filter(([, v]) => v !== null && v !== undefined);
  const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${baseUrl()}${path}?${qs}`);
  if (!res.ok) throw await responseError(path, res);
  return res.json();
}

/** Client for the FastAPI backend at NEXT_PUBLIC_API_URL. */
export const httpApi: Api = {
  getMeta: () => get("/meta"),
  getForecast: (p) => get("/forecast", p),
  getHistory: (p) => get("/history", p),
  getSalinityRisk: (p) => get("/salinity-risk", p),
  getExplain: (p) => get("/explain", p),
  getMetrics: () => get("/metrics"),
  getReport: () => get("/report"),
  getRecommendations: (p) => get("/recommendations", p),
  chat: async (body) => {
    const res = await fetch(`${baseUrl()}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw await responseError("/chat", res);
    return res.json();
  },
};
