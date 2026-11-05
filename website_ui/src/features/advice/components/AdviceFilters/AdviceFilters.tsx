"use client";

import { IssuePicker } from "@/components/common/IssuePicker";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import agri from "@/data/agri.json";
import { STATIONS } from "@/lib/domain/stations";
import styles from "./AdviceFilters.module.css";

const tolerance = agri.salinity_tolerance as Record<string, { name: string }>;
const provinces = agri.provinces as Record<string, string[]>;
const STATION_OPTIONS = STATIONS.map((s) => ({ value: s.id, label: s.name }));

export function AdviceFilters({ station, month, crop, onUpdate, onCrop }: {
  station: string;
  month: string;
  crop: string;
  onUpdate: (patch: { station?: string; month?: string }) => void;
  onCrop: (c: string) => void;
}) {
  const crops = provinces[station] ?? [];
  return (
    <div className={styles.filters}>
      <div className={styles.province}>
        <Select label="Tỉnh" value={station} options={STATION_OPTIONS} onChange={(v) => onUpdate({ station: v })} />
      </div>
      <IssuePicker value={month} onChange={(m) => onUpdate({ month: m })} />
      <Field label="Cây trồng, vật nuôi">
        <Segmented
          label="Lọc theo cây trồng, vật nuôi"
          wrap
          value={crop}
          onChange={onCrop}
          options={[{ value: "all", label: "Tất cả" }, ...crops.map((c) => ({ value: c, label: tolerance[c]?.name ?? c }))]}
        />
      </Field>
    </div>
  );
}
