"use client";

import { useState } from "react";
import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";
import { formatNumber } from "@/lib/utils/format";
import { gapOption, searchOption } from "../../../charts/modelSearch";
import { fromHorizonKey, HORIZON_OPTIONS, type HorizonKey } from "../../../lib/horizonOptions";
import type { SearchConfig } from "../../../types";
import styles from "./SearchCard.module.css";

export interface SearchCardProps {
  search: SearchConfig[];
  maxGap: number;
}

export function SearchCard({ search, maxGap }: SearchCardProps) {
  const [key, setKey] = useState<HorizonKey>("3");
  const h = fromHorizonKey(key);
  const configs = search.filter((s) => s.h === h);
  const chosen = configs.find((c) => c.isSelected);
  const best = configs.reduce((a, b) => (b.oofBa > a.oofBa ? b : a), configs[0]);
  return (
    <Card
      title="Accuracy theo siêu tham số C và w"
      sub="Đường liền: CV. Đường đứt: train. Cột phải: chênh lệch train − CV; vượt giới hạn là quá khớp."
      source="Nguồn: reports/cv_summary.csv, reports/cv_selected.json"
    >
      <div className={styles.tools}>
        <Segmented label="Tầm dự báo" size="sm" value={key} options={HORIZON_OPTIONS} onChange={setKey} />
      </div>
      <div className={styles.grid}>
        <Chart option={searchOption(configs)} height={280} label={`Độ chính xác cân bằng theo C và w khi dự báo trước ${h} tháng`} />
        <Chart option={gapOption(configs, maxGap)} height={280} label={`Chênh lệch train và CV của từng cấu hình khi dự báo trước ${h} tháng`} />
      </div>
      {chosen && best && (
        <p className={styles.note}>
          Chọn C = {formatNumber(chosen.c, 3)}, w = {formatNumber(chosen.w, 1)}: BA CV {formatNumber(chosen.oofBa)}, chênh lệch {formatNumber(chosen.gap)}.
          {best !== chosen && ` Cấu hình có BA cao nhất (${formatNumber(best.oofBa)}) bị loại vì chênh lệch ${formatNumber(best.gap)} vượt ${formatNumber(maxGap)}, tức quá khớp.`}
        </p>
      )}
    </Card>
  );
}
