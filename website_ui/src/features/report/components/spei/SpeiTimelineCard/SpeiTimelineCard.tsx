"use client";

import { useState } from "react";
import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";
import { Select, type SelectOption } from "@/components/ui/Select";
import { STATIONS, STATION_BY_ID } from "@/lib/domain/stations";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { speiTimelineOption } from "../../../charts/spei";
import { fromHorizonKey, HORIZON_OPTIONS, type HorizonKey } from "../../../lib/horizonOptions";
import type { HorizonReport, SpeiPoint } from "../../../types";
import styles from "./SpeiTimelineCard.module.css";

const STATION_OPTIONS: SelectOption<string>[] = STATIONS.map((s) => ({ value: s.id, label: s.name }));

export interface SpeiTimelineCardProps {
  series: SpeiPoint[];
  horizons: HorizonReport[];
}

export function SpeiTimelineCard({ series, horizons }: SpeiTimelineCardProps) {
  const [station, setStation] = useState(STATIONS[0]?.id ?? "");
  const [key, setKey] = useState<HorizonKey>("1");
  const h = fromHorizonKey(key);
  const points = series.filter((p) => p.station === station && p.h === h);
  const scores = horizons.find((x) => x.h === h)?.spei.stations.find((s) => s.station === station);
  return (
    <Card
      title="SPEI-3 thật và dự báo: tập test và sau test"
      sub="Đường đen là SPEI-3 thật, đường màu là dự báo, vùng mờ là khoảng 80%. Theo tháng đích của dự báo."
      source="Nguồn: reports/test_pred_h*.csv, reports/forward/forward_pred_h*.csv"
    >
      <div className={styles.tools}>
        <Select label="Tỉnh" value={station} options={STATION_OPTIONS} onChange={setStation} />
        <Segmented label="Tầm dự báo" size="sm" value={key} options={HORIZON_OPTIONS} onChange={setKey} />
      </div>
      <Chart option={speiTimelineOption(points, h)} height={300}
             label={`SPEI-3 thật và dự báo trước ${h} tháng tại ${STATION_BY_ID[station]?.name ?? station}`} />
      {scores && (
        <p className={styles.note}>
          Tập test, {STATION_BY_ID[station]?.name}: tương quan {formatNumber(scores.r)} (Persistence {formatNumber(scores.persistenceR)}),
          RMSE {formatNumber(scores.rmse)} (Persistence {formatNumber(scores.persistenceRmse)}),
          {scores.coverage !== null && ` ${formatPercent(scores.coverage)} số tháng nằm trong khoảng 80%,`}
          {scores.hitRate !== null && ` đoán đúng lớp ${formatPercent(scores.hitRate)} số tháng.`}
        </p>
      )}
    </Card>
  );
}
