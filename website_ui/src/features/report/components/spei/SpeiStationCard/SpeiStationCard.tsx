"use client";

import { useState } from "react";
import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";
import { STATIONS } from "@/lib/domain/stations";
import { speiStationsOption } from "../../../charts/spei";
import { fromHorizonKey, HORIZON_OPTIONS, type HorizonKey } from "../../../lib/horizonOptions";
import type { HorizonReport } from "../../../types";
import styles from "./SpeiStationCard.module.css";

const STATION_NAMES: Readonly<Record<string, string>> = Object.fromEntries(STATIONS.map((s) => [s.id, s.name]));

export interface SpeiStationCardProps {
  horizons: HorizonReport[];
}

export function SpeiStationCard({ horizons }: SpeiStationCardProps) {
  const [key, setKey] = useState<HorizonKey>("1");
  const h = horizons.find((x) => x.h === fromHorizonKey(key));
  const better = h ? h.spei.stations.filter((s) => s.rmse !== null && s.persistenceRmse !== null && s.rmse < s.persistenceRmse).length : 0;
  return (
    <Card
      title="Sai số SPEI-3 theo từng tỉnh"
      sub="RMSE so với SPEI-3 thật, thấp là tốt. Xếp từ tỉnh dự báo chính xác nhất."
      source="Nguồn: reports/test_pred_h*.csv"
    >
      <div className={styles.tools}>
        <Segmented label="Tầm dự báo" size="sm" value={key} options={HORIZON_OPTIONS} onChange={setKey} />
      </div>
      {h && <Chart option={speiStationsOption(h.spei.stations, STATION_NAMES)} height={420} label={`RMSE SPEI-3 theo tỉnh khi dự báo trước ${h.h} tháng`} />}
      {h && <p className={styles.note}>Mô hình sai ít hơn Persistence ở {better}/{h.spei.stations.length} tỉnh.</p>}
    </Card>
  );
}
