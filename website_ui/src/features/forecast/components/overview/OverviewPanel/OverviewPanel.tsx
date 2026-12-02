"use client";

import { Skeleton } from "@/components/ui/Skeleton";
import type { Forecast, SriThresholds } from "@/lib/api/types";
import { addMonths, isForwardMonth } from "@/lib/domain/calendar";
import { MapLayer } from "@/lib/domain/enums";
import {
  DROUGHT_LEVEL_COLORS, DROUGHT_LEVEL_THRESHOLDS, droughtLevelOf, OFF_SEASON_COLOR, SALINITY_LEVEL_COLORS,
  SALINITY_LEVELS_DESCENDING,
} from "@/lib/domain/scales";
import type { Unit } from "@/lib/domain/stations";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import { formatMonth, formatNumber } from "@/lib/utils/format";
import { DROUGHT_LEVEL_LABELS, OFF_SEASON_LABEL, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import { summarizeRegion } from "../../../lib/regionSummary";
import { checkRegion } from "../../../lib/verification";
import type { ForecastParams, UnitValues } from "../../../types";
import { ProvinceRow } from "../ProvinceRow";
import styles from "./OverviewPanel.module.css";

interface ClassShare {
  key: string;
  label: string;
  color: string;
  count: number;
}

/** Number of units in each class, most severe first; empty classes are dropped. */
function classShares(units: Unit[], values: UnitValues, layer: MapLayer): ClassShare[] {
  if (layer === MapLayer.Drought) {
    return DROUGHT_LEVEL_THRESHOLDS.map(({ level }) => ({
      key: level,
      label: DROUGHT_LEVEL_LABELS[level],
      color: DROUGHT_LEVEL_COLORS[level],
      count: units.filter((u) => {
        const drought = values[u.id]?.drought;
        return drought !== undefined && droughtLevelOf(drought.q50) === level;
      }).length,
    })).filter((share) => share.count > 0);
  }
  const byLevel = SALINITY_LEVELS_DESCENDING.map((level) => ({
    key: level,
    label: SALINITY_LEVEL_LABELS[level],
    color: SALINITY_LEVEL_COLORS[level],
    count: units.filter((u) => values[u.id]?.salinity?.isDrySeason && values[u.id]?.salinity?.level === level).length,
  }));
  const offSeason = units.filter((u) => values[u.id]?.salinity?.isDrySeason === false).length;
  return [...byLevel, { key: "off", label: OFF_SEASON_LABEL, color: OFF_SEASON_COLOR, count: offSeason }]
    .filter((share) => share.count > 0);
}

export interface OverviewPanelProps {
  params: ForecastParams;
  units: Unit[];
  values?: UnitValues;
  /** Raw station forecasts, used to verify the forecast against the observed SPEI-3. */
  forecasts?: Record<string, Forecast>;
  thresholds?: SriThresholds;
  onSelect: (id: string) => void;
}

/** Region summary and province ranking shown when no province is selected; also the keyboard alternative to the map. */
export function OverviewPanel({ params, units, values, forecasts, thresholds, onSelect }: OverviewPanelProps) {
  const range = useIssueRange();
  if (!values) {
    return (
      <>
        <div className={styles.loading}>
          <Skeleton height={110} />
          <Skeleton height={420} />
        </div>
      </>
    );
  }
  const { layer } = params;
  const isDrought = layer === MapLayer.Drought;
  const { rows, headline } = summarizeRegion(units, values, layer);
  const shares = classShares(units, values, layer);
  const total = shares.reduce((sum, share) => sum + share.count, 0) || 1;
  const check = forecasts ? checkRegion(forecasts, params.h) : undefined;

  return (
    <>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Toàn vùng ĐBSCL · dự báo tháng {formatMonth(addMonths(params.month, params.h))}</p>
        <h1>{headline}</h1>
        <p className={styles.meta}>
          Phát hành {formatMonth(params.month)}, trước {params.h} tháng · {isDrought ? "chỉ số SPEI-3" : "chỉ số rủi ro mặn SRI"}
        </p>
        <div className={styles.dist} role="img"
             aria-label={shares.map((share) => `${share.count} tỉnh ${share.label.toLowerCase()}`).join(", ")}>
          {shares.map((share) => <i key={share.key} style={{ flexGrow: share.count, background: share.color }} />)}
        </div>
        <ul className={styles.distKey}>
          {shares.map((share) => (
            <li key={share.key}><i style={{ background: share.color }} /><b>{share.count}</b> {share.label.toLowerCase()}</li>
          ))}
          <li className={styles.total}>/ {total} tỉnh</li>
        </ul>
        {check && (
          <section className={styles.check} aria-label="Kiểm chứng với SPEI-3 thật">
            <h2>
              Kiểm chứng với SPEI-3 thật tháng {formatMonth(check.target)}
              <span className={styles.phase}>{isForwardMonth(params.month, range) ? "Sau tập test" : "Tập test"}</span>
            </h2>
            <dl>
              {check.warning && (
                <>
                  <div>
                    <dt>Bắt được hạn</dt>
                    <dd>{check.warning.droughts ? `${check.warning.hits}/${check.warning.droughts} tỉnh` : "Không tỉnh nào hạn"}</dd>
                  </div>
                  <div>
                    <dt>Báo động giả</dt>
                    <dd>{check.warning.warnings ? `${check.warning.falseAlarms}/${check.warning.warnings} cảnh báo` : "Không cảnh báo"}</dd>
                  </div>
                </>
              )}
              <div><dt>SPEI thật trong khoảng 80%</dt><dd>{check.inInterval}/{check.checked} tỉnh</dd></div>
              <div><dt>Sai số SPEI trung bình</dt><dd>{formatNumber(check.meanAbsoluteError)}</dd></div>
            </dl>
            {!check.warning && <p className={styles.checkNote}>Tầm 3 tháng không phát cảnh báo hạn, chỉ so giá trị SPEI-3.</p>}
          </section>
        )}
      </header>

      <div className={styles.table} data-layer={layer}>
        <div className={styles.th} aria-hidden>
          <span>Tỉnh</span>
          <span>{isDrought ? "SPEI-3 (10–90%)" : "SRI so với ngưỡng"}</span>
          <span className={styles.num}>{isDrought ? "Trung vị" : "SRI"}</span>
          <span className={styles.num}>{isDrought ? "P(hạn)" : "Mức"}</span>
        </div>
        <ul className={styles.rows} aria-label="Các tỉnh, xếp từ nặng đến nhẹ">
          {rows.map((unit) => (
            <ProvinceRow key={unit.id} name={unit.name} layer={layer} value={values[unit.id]} thresholds={thresholds}
                         onClick={() => onSelect(unit.id)} />
          ))}
        </ul>
      </div>
      <p className={styles.hint}>Chọn một tỉnh trên bản đồ hoặc trong bảng để xem chi tiết, biểu đồ và khuyến nghị.</p>
    </>
  );
}
