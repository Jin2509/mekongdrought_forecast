"use client";

import { useSyncExternalStore } from "react";

/**
 * Tracks a CSS media query. Returns `fallback` during prerendering and before hydration, where there is
 * no window to measure.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}
