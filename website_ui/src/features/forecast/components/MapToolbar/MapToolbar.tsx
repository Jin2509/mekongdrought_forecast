"use client";

import { IssuePicker } from "@/components/common/IssuePicker";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import type { Horizon } from "@/lib/api/types";
import { addMonths } from "@/lib/domain/calendar";
import type { Level } from "@/lib/domain/stations";
import { fmtMonth } from "@/lib/utils/format";
import type { ForecastParams, Mode, UpdateParams } from "../../types";
import styles from "./MapToolbar.module.css";

export function MapToolbar({ params, update }: { params: ForecastParams; update: UpdateParams }) {
  return (
    <div className={styles.toolbar}>
      <IssuePicker value={params.month} onChange={(month) => update({ month })} />
      <Field label="Dự báo cho" className={styles.wide}>
        <Segmented<`${Horizon}`>
          label="Tháng dự báo"
          value={`${params.h}` as `${Horizon}`}
          onChange={(h) => update({ h: Number(h) as Horizon })}
          options={([1, 2, 3] as const).map((h) => ({ value: `${h}`, label: fmtMonth(addMonths(params.month, h)) }))}
        />
      </Field>
      <Field label="Lớp bản đồ" className={styles.wide}>
        <Segmented<Mode>
          label="Lớp bản đồ"
          value={params.mode}
          onChange={(mode) => update({ mode })}
          options={[{ value: "drought", label: "Mức hạn" }, { value: "salinity", label: "Nguy cơ mặn" }]}
        />
      </Field>
      <Field label="Địa giới" className={styles.level}>
        <Segmented<Level>
          label="Địa giới"
          value={params.level}
          onChange={(level) => update({ level, unit: null })}
          options={[{ value: "13", label: "13 tỉnh cũ" }, { value: "6", label: "6 tỉnh 2025" }]}
        />
      </Field>
    </div>
  );
}
