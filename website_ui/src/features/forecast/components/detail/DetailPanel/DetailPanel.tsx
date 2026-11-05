"use client";

import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ShareButton } from "@/components/ui/ShareButton";
import type { Forecast, SalinityRisk } from "@/lib/api/types";
import type { Unit } from "@/lib/domain/stations";
import { useUnitDetail } from "../../../hooks/useUnitDetail";
import type { ForecastParams } from "../../../types";
import { PanelShell } from "../../PanelShell";
import { DetailHeader } from "../DetailHeader";
import { DroughtCards } from "../DroughtCards";
import { SalinityCards } from "../SalinityCards";
import { StatTiles } from "../StatTiles";
import styles from "./DetailPanel.module.css";

export function DetailPanel({ unit, params, forecasts, risk, onClose }: {
  unit: Unit;
  params: ForecastParams;
  forecasts: Record<string, Forecast>;
  risk: SalinityRisk;
  onClose: () => void;
}) {
  const { month, h, mode } = params;
  const detail = useUnitDetail({ unit, month, h, forecasts, risk });
  const adviceHref = `/khuyen-nghi/?station=${unit.members[0]}&month=${month}`;

  const drought = <DroughtCards fc={detail.fc} spei={detail.spei} shap={detail.shap} target={detail.current.target} />;
  const salinity = <SalinityCards salinity={detail.salinity} risk={risk} flow={detail.flow} month={month} />;

  return (
    <PanelShell>
      <DetailHeader unit={unit} month={month} onClose={onClose} />
      <StatTiles current={detail.current} salinity={detail.salinity} />
      <div className={styles.actions}>
        <ButtonLink href={adviceHref} grow>
          Xem khuyến nghị canh tác <Icon name="arrowRight" size={17} />
        </ButtonLink>
        <ShareButton label="Chia sẻ tỉnh này" title={`Dự báo hạn mặn ${unit.name}`} />
      </div>
      <div className={styles.cards}>
        {mode === "drought" ? <>{drought}{salinity}</> : <>{salinity}{drought}</>}
      </div>
    </PanelShell>
  );
}
