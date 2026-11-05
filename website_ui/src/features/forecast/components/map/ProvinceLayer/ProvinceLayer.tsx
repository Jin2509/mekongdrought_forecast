"use client";

import type { MapUnit } from "../../../lib/mapData";
import { describeUnit, unitFill } from "../../../lib/unitDisplay";
import type { Mode, UnitValues } from "../../../types";
import styles from "./ProvinceLayer.module.css";

export interface HoverEvent {
  id: string;
  clientX: number;
  clientY: number;
}

/** Các tỉnh tô màu theo dữ liệu: bấm được, đi được bằng bàn phím. */
export function ProvinceLayer({ units, mode, values, selected, onSelect, onHover, onLeave }: {
  units: MapUnit[];
  mode: Mode;
  values: UnitValues | null;
  selected: string | null;
  onSelect: (id: string) => void;
  onHover: (e: HoverEvent) => void;
  onLeave: () => void;
}) {
  return units.map((u) => {
    const v = values?.[u.id];
    return (
      <path
        key={u.id}
        d={u.d}
        className={styles.unit}
        style={{ fill: unitFill(mode, v) }}
        tabIndex={0}
        role="button"
        aria-pressed={u.id === selected}
        aria-label={describeUnit(u.name, mode, v)}
        onClick={() => onSelect(u.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(u.id);
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "touch") onHover({ id: u.id, clientX: e.clientX, clientY: e.clientY });
        }}
        onPointerLeave={onLeave}
      />
    );
  });
}
