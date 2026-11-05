"use client";

import { Skeleton } from "@/components/ui/Skeleton";
import { addMonths } from "@/lib/domain/calendar";
import type { Unit } from "@/lib/domain/stations";
import { fmtMonth } from "@/lib/utils/format";
import { summarizeRegion } from "../../../lib/regionSummary";
import type { ForecastParams, UnitValues } from "../../../types";
import { PanelShell } from "../../PanelShell";
import { ProvinceRow } from "../ProvinceRow";
import styles from "./OverviewPanel.module.css";

/** Khi chưa chọn tỉnh: tóm tắt toàn vùng và danh sách tỉnh, cũng là cách dùng thay bản đồ cho bàn phím, trình đọc màn hình. */
export function OverviewPanel({ params, units, values, onSelect }: {
  params: ForecastParams;
  units: Unit[];
  values: UnitValues | null;
  onSelect: (id: string) => void;
}) {
  if (!values) {
    return (
      <PanelShell>
        <div className={styles.loading}>
          <Skeleton height={96} />
          <Skeleton height={420} />
        </div>
      </PanelShell>
    );
  }
  const { rows, headline } = summarizeRegion(units, values, params.mode);

  return (
    <PanelShell>
      <header className={styles.head}>
        <p className={styles.kicker}>Toàn vùng · tháng {fmtMonth(addMonths(params.month, params.h))}</p>
        <h1>{headline}</h1>
        <p className={styles.hint}>Chọn một tỉnh trên bản đồ hoặc trong danh sách để xem chi tiết.</p>
      </header>
      <ul className={styles.rows}>
        {rows.map((u) => (
          <ProvinceRow key={u.id} name={u.name} mode={params.mode} value={values[u.id]} onClick={() => onSelect(u.id)} />
        ))}
      </ul>
    </PanelShell>
  );
}
