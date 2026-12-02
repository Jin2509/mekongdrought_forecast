"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import type { Forecast, History, SalinityRisk, ShapValue } from "@/lib/api/types";
import { unitDrought, unitSalinity, type UnitSalinity } from "../lib/aggregate";
import { addMonths } from "@/lib/domain/calendar";
import type { Unit } from "@/lib/domain/stations";
import { useAsync } from "@/lib/hooks/useAsync";
import { mean } from "@/lib/utils/math";
import type { UnitForecast } from "../types";

/** Months of history shown before the issue month in the detail charts. */
export const HISTORY_MONTHS = 60;

export interface SpeiHistory {
  months: string[];
  spei3: (number | null)[];
}

export interface UnitExplanation {
  base: number;
  prediction: number;
  values: ShapValue[];
}

export interface UnitDetail {
  forecast: UnitForecast;
  current: UnitForecast["horizons"][number];
  salinity?: UnitSalinity;
  salinityByHorizon: (UnitSalinity | undefined)[];
  spei?: SpeiHistory;
  shap?: UnitExplanation;
  flow?: History;
}

const HORIZONS = [1, 2, 3] as const;

/**
 * Everything the detail panel needs for one unit. Merged provinces average their member stations:
 * SPEI history and SHAP values with equal weights; raw feature values are hidden because an average
 * of raw inputs from different stations is not meaningful.
 */
export function useUnitDetail({ unit, month, h, forecasts, risk }: {
  unit: Unit;
  month: string;
  h: number;
  forecasts: Record<string, Forecast>;
  risk: SalinityRisk;
}): UnitDetail {
  const { members } = unit;
  const memberKey = members.join();
  const from = addMonths(month, -HISTORY_MONTHS + 1);

  const history = useAsync(
    () => Promise.all(members.map((id) => api.getHistory({ station: id, from, to: month }))),
    [memberKey, month],
  );
  const explanation = useAsync(
    () => Promise.all(members.map((id) => api.getExplain({ station: id, h, month }))),
    [memberKey, month, h],
  );

  const forecast = useMemo<UnitForecast>(() => ({
    horizons: HORIZONS.flatMap((x) => {
      const drought = unitDrought(unit, forecasts, x);
      if (!drought) return [];
      return [{ h: x, ...drought, observed: mean(members.map((id) => forecasts[id]?.horizons[x - 1]?.observed)) }];
    }),
  }), [unit, forecasts, members]);

  const salinityByHorizon = useMemo(() => HORIZONS.map((x) => unitSalinity(unit, risk, x)), [unit, risk]);

  const spei = useMemo<SpeiHistory | undefined>(() => {
    const series = history.data;
    if (!series) return undefined;
    const { months } = series[0];
    return { months, spei3: months.map((_, i) => mean(series.map((x) => x.spei3[i]))) };
  }, [history.data]);

  const shap = useMemo<UnitExplanation | undefined>(() => {
    const explanations = explanation.data;
    if (!explanations) return undefined;
    const [first] = explanations;
    const values = first.values.map((v) => {
      const contributions = explanations.map((e) => e.values.find((x) => x.feature === v.feature)?.shap ?? 0);
      return { ...v, shap: mean(contributions) ?? 0, raw: members.length > 1 ? null : v.raw };
    }).sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap));
    return { base: first.base, prediction: mean(explanations.map((e) => e.prediction)) ?? 0, values };
  }, [explanation.data, members.length]);

  return {
    forecast,
    current: forecast.horizons[h - 1] ?? forecast.horizons[0],
    salinity: salinityByHorizon[h - 1],
    salinityByHorizon,
    spei,
    shap,
    flow: history.data?.[0],
  };
}
