import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { Forecast } from "@/lib/api/types";
import { WarningOutcome } from "@/lib/domain/enums";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { formatMonth, formatNumber, formatPercent } from "@/lib/utils/format";
import { WARNING_OUTCOME_LABELS } from "@/locales/vi";
import { checkHorizon, type HorizonCheck } from "../../../lib/verification";
import styles from "./VerificationCard.module.css";

const OUTCOME_ICONS: Readonly<Record<WarningOutcome, IconName>> = {
  [WarningOutcome.Hit]: "check",
  [WarningOutcome.CorrectNegative]: "check",
  [WarningOutcome.FalseAlarm]: "close",
  [WarningOutcome.Miss]: "alert",
};

const isGood = (outcome: WarningOutcome) => outcome === WarningOutcome.Hit || outcome === WarningOutcome.CorrectNegative;

export interface VerificationCardProps {
  /** Forecasts of the unit's member stations; a merged 2025 province lists each legacy province. */
  forecasts: Forecast[];
  h: number;
  /** The issue month is after the test split: scored on SPEI-3 downloaded after the model was frozen. */
  isForward: boolean;
}

function Warning({ check }: { check: HorizonCheck }) {
  if (check.isWarned === undefined) return <span className={styles.muted}>Chỉ xem xác suất</span>;
  return <b>{check.isWarned ? "Có" : "Không"}</b>;
}

function Result({ check }: { check: HorizonCheck }) {
  if (check.observed === undefined) return <span className={styles.muted}>Chưa có số đo</span>;
  return (
    <>
      {check.outcome && (
        <span className={styles.badge} data-good={isGood(check.outcome)}>
          <Icon name={OUTCOME_ICONS[check.outcome]} size={13} />
          {WARNING_OUTCOME_LABELS[check.outcome]}
        </span>
      )}
      <span className={styles.sub}>{check.isInInterval ? "SPEI thật trong khoảng 80%" : "SPEI thật ngoài khoảng 80%"}</span>
    </>
  );
}

/**
 * Forecast against the later observed SPEI-3 for each target month: the yes/no drought warning and its outcome
 * (1 and 2 months ahead), the forecast SPEI-3 with its 80% interval, and the error of the median.
 */
export function VerificationCard({ forecasts, h, isForward }: VerificationCardProps) {
  const isMerged = forecasts.length > 1;
  return (
    <Card
      title="Kiểm chứng: dự báo so với SPEI-3 thật"
      sub={`${isForward
        ? "Sau tập test: mô hình đóng băng dự báo, SPEI-3 thật tải mới sau khi mô hình đã khóa."
        : "Tháng phát hành thuộc tập test, mô hình chưa từng thấy đáp án."} Cảnh báo hạn chỉ có ở tầm 1 và 2 tháng; tầm 3 tháng chỉ so giá trị SPEI-3.`}
      source={isForward
        ? "Nguồn: reports/forward/forward_pred_h*.csv, SPEI-3 từ ERA5 tải mới"
        : "Nguồn: dự báo out-of-sample (reports/test_pred_h*.csv), SPEI-3 từ ERA5"}
    >
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Tháng đích</th>
              <th scope="col">SPEI-3 dự báo</th>
              <th scope="col">Cảnh báo hạn</th>
              <th scope="col">SPEI-3 thật</th>
              <th scope="col">Kết quả</th>
            </tr>
          </thead>
          {forecasts.map((f) => (
            <tbody key={f.station}>
              {isMerged && (
                <tr className={styles.group}><th scope="rowgroup" colSpan={5}>{STATION_BY_ID[f.station]?.name ?? f.station}</th></tr>
              )}
              {f.horizons.map(checkHorizon).map((c) => (
                <tr key={c.h} data-current={c.h === h || undefined}>
                  <th scope="row">{formatMonth(c.target)}<span className={styles.sub}>trước {c.h} tháng</span></th>
                  <td>
                    {formatNumber(c.q50)}
                    <span className={styles.sub}>80%: {formatNumber(c.q10)} đến {formatNumber(c.q90)}</span>
                  </td>
                  <td>
                    <Warning check={c} />
                    <span className={styles.sub}>P(hạn) {formatPercent(c.pDrought)}</span>
                  </td>
                  <td>
                    {formatNumber(c.observed)}
                    {c.observed !== undefined && (
                      <span className={styles.sub}>{c.isObservedDrought ? "Hạn" : "Không hạn"} · sai số {formatNumber(c.error)}</span>
                    )}
                  </td>
                  <td><Result check={c} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className={styles.note}>Hạn khi SPEI-3 ≤ −1. Sai số = SPEI-3 dự báo − SPEI-3 thật; âm là dự báo khô hơn thực tế.</p>
    </Card>
  );
}
