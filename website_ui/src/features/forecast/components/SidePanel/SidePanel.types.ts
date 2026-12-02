import type { ReactNode } from "react";

export interface SidePanelProps {
  width: number;
  isCollapsed: boolean;
  isResizing: boolean;
  onWidthChange: (width: number) => void;
  onResizingChange: (isResizing: boolean) => void;
  onToggle: () => void;
  onResetWidth: () => void;
  children: ReactNode;
}
