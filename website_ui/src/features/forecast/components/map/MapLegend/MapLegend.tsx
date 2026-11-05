import { ScaleList } from "@/components/common/ScaleList";
import { LEVEL_COLORS, LEVEL_NAMES, SPEI_BINS } from "@/lib/domain/scales";
import type { Mode } from "../../../types";
import styles from "./MapLegend.module.css";

const DROUGHT = SPEI_BINS.map((b) => ({ color: b.color, label: b.label, note: b.range }));
const SALINITY = [
  ...(["high", "medium", "low"] as const).map((k) => ({ color: LEVEL_COLORS[k], label: LEVEL_NAMES[k] })),
  { color: LEVEL_COLORS.off, label: "Ngoài mùa khô" },
];

export function MapLegend({ mode }: { mode: Mode }) {
  return (
    <div className={styles.legend} aria-label="Chú giải">
      <strong>{mode === "drought" ? "Mức hạn (SPEI-3)" : "Nguy cơ mặn (SRI)"}</strong>
      <ScaleList items={mode === "drought" ? DROUGHT : SALINITY} />
    </div>
  );
}
