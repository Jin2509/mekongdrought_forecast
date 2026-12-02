"use client";

import { Segmented } from "@/components/ui/Segmented";
import { BoundaryLevel, MapLayer } from "@/lib/domain/enums";
import { BOUNDARY_LEVEL_LABELS, BOUNDARY_LEVEL_SHORT_LABELS, MAP_LAYER_INDEX_LABELS, MAP_LAYER_LABELS } from "@/locales/vi";
import type { ForecastParams, UpdateParams } from "../../types";
import styles from "./MapControls.module.css";

const LAYER_OPTIONS = Object.values(MapLayer).map((value) => ({
  value,
  label: MAP_LAYER_LABELS[value],
  title: `${MAP_LAYER_LABELS[value]} (${MAP_LAYER_INDEX_LABELS[value]})`,
}));

const LEVEL_OPTIONS = Object.values(BoundaryLevel).map((value) => ({
  value,
  label: BOUNDARY_LEVEL_SHORT_LABELS[value],
  title: BOUNDARY_LEVEL_LABELS[value],
}));

export interface LayerSwitchProps {
  params: ForecastParams;
  onUpdate: UpdateParams;
}

/** One row: the data layer on the left, the boundary set on the right. */
export function LayerSwitch({ params, onUpdate }: LayerSwitchProps) {
  return (
    <div className={styles.layers}>
      <Segmented label="Lớp bản đồ" value={params.layer} options={LAYER_OPTIONS}
                 onChange={(layer) => onUpdate({ layer })} />
      <span className={styles.separator} aria-hidden />
      <Segmented label="Địa giới" size="sm" value={params.level} options={LEVEL_OPTIONS}
                 onChange={(level) => onUpdate({ level, unitId: undefined })} />
    </div>
  );
}
