import { httpApi } from "./http";
import type { Api } from "./types";

/** Data access entry point. Every call goes to the FastAPI backend at NEXT_PUBLIC_API_URL. */
export const api: Api = httpApi;
