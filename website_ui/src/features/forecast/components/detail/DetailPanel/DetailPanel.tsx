"use client";

import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { isForwardMonth } from "@/lib/domain/calendar";
import { MapLayer } from "@/lib/domain/enums";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import { useUnitDetail } from "../../../hooks/useUnitDetail";
import { DetailHeader } from "../DetailHeader";
import { DroughtCards } from "../DroughtCards";
import { ForecastHero } from "../ForecastHero";
import { HorizonStrip } from "../HorizonStrip";
import { SalinityCards } from "../SalinityCards";
import { VerificationCard } from "../VerificationCard";
import type { DetailPanelProps } from "./DetailPanel.types";
import styles from "./DetailPanel.module.css";

/** Selected province: headline figure, the three forecast months, then drought and salinity charts. */
export function DetailPanel({ unit, params, forecasts, risk, onHorizonChange, onClose }: DetailPanelProps) {
  const { month, h, layer } = params;
  const detail = useUnitDetail({ unit, month, h, forecasts, risk });
  const range = useIssueRange();
  const adviceHref = `/advice/?station=${unit.members[0]}&month=${month}`;
  const isDroughtFirst = layer === MapLayer.Drought;

  const drought = (
    <DroughtCards forecast={detail.forecast} spei={detail.spei} shap={detail.shap} target={detail.current.target} month={month} />
  );
  const salinity = detail.salinity && (
    <SalinityCards salinity={detail.salinity} risk={risk} flow={detail.flow} month={month} />
  );

  return (
    <>
      <DetailHeader unit={unit} month={month} onClose={onClose} />
      <div className={styles.stack}>
        <ForecastHero current={detail.current} salinity={detail.salinity} h={h} />
        <HorizonStrip forecast={detail.forecast} salinityByHorizon={detail.salinityByHorizon} h={h}
                      onHorizonChange={onHorizonChange} />
        <VerificationCard forecasts={unit.members.flatMap((id) => forecasts[id] ?? [])} h={h}
                          isForward={isForwardMonth(month, range)} />
        <ButtonLink href={adviceHref} isFullWidth>
          Xem khuyến nghị canh tác cho {unit.name} <Icon name="arrowRight" size={16} />
        </ButtonLink>
        <h2 className={styles.section}>{isDroughtFirst ? "Diễn biến hạn" : "Diễn biến mặn"}</h2>
        {isDroughtFirst ? drought : salinity}
        <h2 className={styles.section}>{isDroughtFirst ? "Nguy cơ mặn" : "Diễn biến hạn"}</h2>
        {isDroughtFirst ? salinity : drought}
      </div>
    </>
  );
}
