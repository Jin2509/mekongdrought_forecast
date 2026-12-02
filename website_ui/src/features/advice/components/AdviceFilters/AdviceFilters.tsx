"use client";

import { IssuePicker } from "@/components/common/IssuePicker";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import agri from "@/data/agri.json";
import { STATIONS } from "@/lib/domain/stations";
import { ALL_CROPS } from "../../constants";
import type { AdviceFilterPatch } from "../../types";
import styles from "./AdviceFilters.module.css";

const CROP_NAMES = agri.salinity_tolerance as Record<string, { name: string }>;
const CROPS_BY_STATION = agri.provinces as Record<string, string[]>;
const STATION_OPTIONS = STATIONS.map((s) => ({ value: s.id, label: s.name }));

export interface AdviceFiltersProps {
  station: string;
  month: string;
  crop: string;
  onUpdate: (patch: AdviceFilterPatch) => void;
  onCropChange: (crop: string) => void;
}

export function AdviceFilters({ station, month, crop, onUpdate, onCropChange }: AdviceFiltersProps) {
  const crops = CROPS_BY_STATION[station] ?? [];
  return (
    <div className={styles.filters}>
      <div className={styles.province}>
        <Select label="Tỉnh" value={station} options={STATION_OPTIONS} onChange={(value) => onUpdate({ station: value })} />
      </div>
      <IssuePicker value={month} onChange={(value) => onUpdate({ month: value })} />
      <Field label="Cây trồng, vật nuôi">
        <Segmented
          label="Lọc theo cây trồng, vật nuôi"
          shouldWrap
          value={crop}
          onChange={onCropChange}
          options={[
            { value: ALL_CROPS, label: "Tất cả" },
            ...crops.map((c) => ({ value: c, label: CROP_NAMES[c]?.name ?? c })),
          ]}
        />
      </Field>
    </div>
  );
}
