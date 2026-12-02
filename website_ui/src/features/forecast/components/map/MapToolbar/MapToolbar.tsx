import { Icon } from "@/components/ui/Icon";
import styles from "./MapToolbar.module.css";

export interface MapToolbarProps {
  isDisabled: boolean;
  is3d: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onToggle3d: () => void;
}

/** Compact vertical map toolbar: 2D/3D switch, zoom in, zoom out, and reframe the whole delta. */
export function MapToolbar({ isDisabled, is3d, onZoomIn, onZoomOut, onReset, onToggle3d }: MapToolbarProps) {
  const viewLabel = is3d ? "Chuyển sang bản đồ phẳng" : "Chuyển sang bản đồ 3D";
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Điều khiển bản đồ" aria-orientation="vertical">
      <button type="button" className={styles.view} aria-pressed={is3d} aria-label={viewLabel} title={viewLabel}
              disabled={isDisabled} onClick={onToggle3d}>
        {is3d ? "3D" : "2D"}
      </button>
      <span className={styles.divider} aria-hidden />
      <button type="button" aria-label="Phóng to" title="Phóng to" disabled={isDisabled} onClick={onZoomIn}>
        <Icon name="plus" size={16} />
      </button>
      <button type="button" aria-label="Thu nhỏ" title="Thu nhỏ" disabled={isDisabled} onClick={onZoomOut}>
        <Icon name="minus" size={16} />
      </button>
      <span className={styles.divider} aria-hidden />
      <button type="button" aria-label="Xem toàn vùng" title="Xem toàn vùng" disabled={isDisabled} onClick={onReset}>
        <Icon name="reset" size={15} />
      </button>
    </div>
  );
}
