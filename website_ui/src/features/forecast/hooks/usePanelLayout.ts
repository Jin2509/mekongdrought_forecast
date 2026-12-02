"use client";

import { useCallback, useEffect, useState } from "react";
import { PANEL_DEFAULT_WIDTH, PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "../constants";

const STORAGE_KEY = "mekodrought.forecastPanel";

interface StoredLayout {
  width: number;
  isCollapsed: boolean;
}

export interface PanelLayout extends StoredLayout {
  isResizing: boolean;
  setWidth: (width: number) => void;
  setIsResizing: (isResizing: boolean) => void;
  toggle: () => void;
  expand: () => void;
  resetWidth: () => void;
}

/** Clamps a panel width to its limits; the maximum is also capped at half the viewport. */
export function clampPanelWidth(width: number): number {
  const viewportCap = typeof window === "undefined" ? PANEL_MAX_WIDTH : window.innerWidth * 0.5;
  return Math.round(Math.min(Math.max(width, PANEL_MIN_WIDTH), Math.max(PANEL_MIN_WIDTH, Math.min(PANEL_MAX_WIDTH, viewportCap))));
}

function readStored(): StoredLayout | undefined {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return undefined;
    const { width, isCollapsed } = parsed as Partial<StoredLayout>;
    if (typeof width !== "number" || typeof isCollapsed !== "boolean") return undefined;
    return { width: clampPanelWidth(width), isCollapsed };
  } catch {
    return undefined;
  }
}

/**
 * Width and collapsed state of the forecast side panel. Both are a per-viewer convenience kept in
 * localStorage; storage may be unavailable (private mode), in which case the defaults apply.
 */
export function usePanelLayout(): PanelLayout {
  const [layout, setLayout] = useState<StoredLayout>({ width: PANEL_DEFAULT_WIDTH, isCollapsed: false });
  const [isResizing, setIsResizing] = useState(false);
  const [isRestored, setIsRestored] = useState(false);

  // Restore after mount: the page is prerendered, so reading storage during render would break hydration.
  useEffect(() => {
    const stored = readStored();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of a client-only preference
    if (stored) setLayout(stored);
    setIsRestored(true);
  }, []);

  useEffect(() => {
    if (!isRestored || isResizing) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Storage is optional; the layout still works for this visit.
    }
  }, [layout, isRestored, isResizing]);

  // Keep the width valid when the window shrinks.
  useEffect(() => {
    const handleResize = () => setLayout((current) => ({ ...current, width: clampPanelWidth(current.width) }));
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const setWidth = useCallback((width: number) => setLayout((current) => ({ ...current, width: clampPanelWidth(width) })), []);
  const toggle = useCallback(() => setLayout((current) => ({ ...current, isCollapsed: !current.isCollapsed })), []);
  const expand = useCallback(() => setLayout((current) => ({ ...current, isCollapsed: false })), []);
  const resetWidth = useCallback(() => setWidth(PANEL_DEFAULT_WIDTH), [setWidth]);

  return { ...layout, isResizing, setWidth, setIsResizing, toggle, expand, resetWidth };
}
