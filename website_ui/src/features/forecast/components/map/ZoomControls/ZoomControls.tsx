import { Icon } from "@/components/ui/Icon";
import styles from "./ZoomControls.module.css";

export function ZoomControls({ zoomed, onZoom, onReset }: { zoomed: boolean; onZoom: (factor: number) => void; onReset: () => void }) {
  return (
    <div className={styles.zoom} role="group" aria-label="Phóng to thu nhỏ bản đồ">
      <button type="button" aria-label="Phóng to" onClick={() => onZoom(1.6)}><Icon name="plus" size={18} /></button>
      <button type="button" aria-label="Thu nhỏ" onClick={() => onZoom(1 / 1.6)}><Icon name="minus" size={18} /></button>
      {zoomed && <button type="button" aria-label="Về khung ban đầu" onClick={onReset}><Icon name="reset" size={17} /></button>}
    </div>
  );
}
