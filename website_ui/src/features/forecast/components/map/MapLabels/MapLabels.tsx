import { MAP, type MapUnit } from "../../../lib/mapData";
import styles from "./MapLabels.module.css";

// Đẩy nhãn khỏi chỗ chật hoặc đè lên nhánh sông (đơn vị SVG).
const NUDGE: Record<string, [number, number]> = {
  DT: [-6, 6], LA: [34, -8], TG: [12, 0], BT: [10, 0], VL: [-8, 0], KG: [-8, 0], HG: [4, 0],
};
const TEXT: Record<string, string> = { "Tây Ninh": "Tây Ninh (phần Long An)" };
const PLACE_CLASS: Record<string, string> = {
  country: styles.country, region: styles.region, sea: styles.sea, island: styles.island,
};

export function MapLabels({ units, selected }: { units: MapUnit[]; selected: string | null }) {
  return (
    <>
      {MAP.places.map((p) => (
        <g key={p.name} transform={`translate(${p.at[0]} ${p.at[1]})`}>
          <text className={`${styles.place} ${PLACE_CLASS[p.kind]}`}>{p.name}</text>
        </g>
      ))}
      {units.map((u) => {
        const [dx, dy] = NUDGE[u.id] ?? [0, 0];
        return (
          <g key={u.id} transform={`translate(${u.label[0] + dx} ${u.label[1] + dy})`}>
            <text className={styles.label} data-selected={u.id === selected || undefined}>{TEXT[u.id] ?? u.name}</text>
          </g>
        );
      })}
    </>
  );
}
