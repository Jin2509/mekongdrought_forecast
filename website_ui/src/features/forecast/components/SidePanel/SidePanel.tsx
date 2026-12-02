"use client";

import { useId, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { PANEL_KEYBOARD_STEP, PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "../../constants";
import type { SidePanelProps } from "./SidePanel.types";
import styles from "./SidePanel.module.css";

/**
 * Collapsible, resizable panel docked over the right edge of the map. The left edge is a separator that can
 * be dragged, moved with the arrow keys, or double-clicked to restore the default width.
 */
export function SidePanel({
  width, isCollapsed, isResizing, onWidthChange, onResizingChange, onToggle, onResetWidth, children,
}: SidePanelProps) {
  const bodyId = useId();
  const drag = useRef<{ startX: number; startWidth: number } | undefined>(undefined);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startWidth: width };
    onResizingChange(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    onWidthChange(drag.current.startWidth + drag.current.startX - event.clientX);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = undefined;
    onResizingChange(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: PANEL_KEYBOARD_STEP, ArrowRight: -PANEL_KEYBOARD_STEP };
    if (event.key in steps) {
      event.preventDefault();
      onWidthChange(width + steps[event.key]);
    } else if (event.key === "Home") {
      event.preventDefault();
      onWidthChange(PANEL_MIN_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      onWidthChange(PANEL_MAX_WIDTH);
    }
  }

  return (
    <aside className={styles.panel} aria-label="Thông tin dự báo" data-collapsed={isCollapsed || undefined}
           data-resizing={isResizing || undefined} style={{ "--panel-width": `${width}px` } as CSSProperties}>
      <div className={styles.resizer} role="separator" aria-orientation="vertical" tabIndex={isCollapsed ? -1 : 0}
           aria-label="Đổi độ rộng bảng thông tin" aria-controls={bodyId}
           aria-valuemin={PANEL_MIN_WIDTH} aria-valuemax={PANEL_MAX_WIDTH} aria-valuenow={width}
           title="Kéo để đổi độ rộng, nhấp đúp để về mặc định"
           onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}
           onPointerCancel={handlePointerUp} onKeyDown={handleKeyDown} onDoubleClick={onResetWidth} />
      <button type="button" className={styles.toggle} aria-controls={bodyId} aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? "Mở bảng thông tin" : "Thu gọn bảng thông tin"}
              title={isCollapsed ? "Mở bảng thông tin" : "Thu gọn bảng thông tin"} onClick={onToggle}>
        <Icon name={isCollapsed ? "chevronLeft" : "chevronRight"} size={16} />
      </button>
      <div id={bodyId} className={styles.body} inert={isCollapsed}>
        {children}
      </div>
    </aside>
  );
}
