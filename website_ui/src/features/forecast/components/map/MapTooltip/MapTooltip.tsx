import { MapLayer } from "@/lib/domain/enums";
import { droughtLevelOf, OFF_SEASON_COLOR, SALINITY_LEVEL_COLORS, speiColor } from "@/lib/domain/scales";
import { formatMonth, formatNumber, formatPercent } from "@/lib/utils/format";
import { DROUGHT_LEVEL_LABELS, LOADING_LABEL, OFF_SEASON_LABEL, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import type { UnitValue } from "../../../types";
import type { MapTooltipProps } from "./MapTooltip.types";
import styles from "./MapTooltip.module.css";

function TooltipBody({ layer, value }: { layer: MapLayer; value?: UnitValue }) {
  if (layer === MapLayer.Drought && value?.drought) {
    const { q50, q10, q90, probs, target } = value.drought;
    return (
      <>
        <p className={styles.lead}>
          <i style={{ background: speiColor(q50) }} />
          <span className={styles.big}>{formatNumber(q50)}</span>
          <span>{DROUGHT_LEVEL_LABELS[droughtLevelOf(q50)]}</span>
        </p>
        <dl>
          <div><dt>Xác suất hạn</dt><dd>{formatPercent(probs.drought)}</dd></div>
          <div><dt>Xác suất ẩm</dt><dd>{formatPercent(probs.wet)}</dd></div>
          <div><dt>Khoảng 10–90%</dt><dd>{formatNumber(q10, 1)} … {formatNumber(q90, 1)}</dd></div>
        </dl>
        <p className={styles.foot}>SPEI-3 dự báo cho {formatMonth(target)}</p>
      </>
    );
  }
  if (layer === MapLayer.Salinity && value?.salinity) {
    const { isDrySeason, level, sri, target } = value.salinity;
    return (
      <>
        <p className={styles.lead}>
          <i style={{ background: isDrySeason ? SALINITY_LEVEL_COLORS[level] : OFF_SEASON_COLOR }} />
          {isDrySeason && <span className={styles.big}>{formatNumber(sri)}</span>}
          <span>{isDrySeason ? `Nguy cơ ${SALINITY_LEVEL_LABELS[level].toLowerCase()}` : OFF_SEASON_LABEL}</span>
        </p>
        <p className={styles.foot}>Chỉ số rủi ro mặn cho {formatMonth(target)}</p>
      </>
    );
  }
  return <p className={styles.foot}>{LOADING_LABEL}</p>;
}

export function MapTooltip({ name, layer, value, x, y, isFlipped }: MapTooltipProps) {
  return (
    <div className={styles.tooltip} style={{ left: x, top: y }} data-flip={isFlipped || undefined}>
      <strong className={styles.name}>{name}</strong>
      <TooltipBody layer={layer} value={value} />
    </div>
  );
}
