"use client";

import { IssuePicker } from "@/components/common/IssuePicker";
import { Segmented } from "@/components/ui/Segmented";
import type { Horizon } from "@/lib/api/types";
import { addMonths } from "@/lib/domain/calendar";
import { formatMonth } from "@/lib/utils/format";
import type { ForecastParams, UpdateParams } from "../../types";
import styles from "./MapControls.module.css";

const HORIZONS: readonly Horizon[] = [1, 2, 3];

export interface TimelineProps {
  params: ForecastParams;
  onUpdate: UpdateParams;
}

/** Issue month on the left, the three forecast months on the right, as in the Ventusky timeline. */
export function Timeline({ params, onUpdate }: TimelineProps) {
  const options = HORIZONS.map((h) => ({
    value: String(h) as `${Horizon}`,
    label: formatMonth(addMonths(params.month, h)),
    title: `Dự báo trước ${h} tháng`,
  }));
  return (
    <div className={styles.timeline}>
      <div className={styles.group}>
        <span className={styles.caption}>Phát hành</span>
        <IssuePicker label={null} placement="up" value={params.month} onChange={(month) => onUpdate({ month })} />
      </div>
      <span className={styles.separator} aria-hidden />
      <div className={styles.group}>
        <span className={styles.caption}>Dự báo cho</span>
        <Segmented label="Tháng dự báo" value={String(params.h) as `${Horizon}`} options={options} isFullWidth
                   onChange={(h) => onUpdate({ h: Number(h) as Horizon })} />
      </div>
    </div>
  );
}
