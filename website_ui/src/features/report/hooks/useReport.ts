"use client";

import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks/useAsync";
import { toReport } from "../lib/reportData";
import type { Report } from "../types";

/** Loads the evaluation report from the API; it is rebuilt on the server whenever reports/ changes. */
export function useReport(): { report?: Report; error?: Error } {
  const { data, error } = useAsync(() => api.getReport().then(toReport), []);
  return { report: data, error };
}
