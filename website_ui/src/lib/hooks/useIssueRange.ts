"use client";

import { useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { type IssueRange, STATIC_ISSUE_RANGE } from "@/lib/domain/calendar";

let range: IssueRange = STATIC_ISSUE_RANGE;
let request: Promise<void> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // One request per page load, shared by every component that shows months.
  request ??= api.getMeta()
    .then((published) => {
      range = { firstIssue: published.firstIssue, latest: published.latest, testEnd: published.testEnd };
      listeners.forEach((notify) => notify());
    })
    // On failure the static range stays; the data requests on the page report the error themselves.
    .catch(() => undefined);
  return () => listeners.delete(listener);
}

const getSnapshot = (): IssueRange => range;
const getServerSnapshot = (): IssueRange => STATIC_ISSUE_RANGE;

/**
 * Issue months the API has published. Renders the build-time range first (static export, no server) and
 * switches to the API range once `/meta` answers, so hydration always matches the prerendered HTML.
 */
export function useIssueRange(): IssueRange {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
