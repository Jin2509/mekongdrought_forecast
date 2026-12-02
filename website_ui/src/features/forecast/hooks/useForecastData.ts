"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import type { Forecast, SalinityRisk } from "@/lib/api/types";
import { unitDrought, unitSalinity } from "../lib/aggregate";
import { STATIONS, type Unit } from "@/lib/domain/stations";
import { useAsync } from "@/lib/hooks/useAsync";
import type { UnitValues } from "../types";

export interface ForecastData {
  forecasts: Record<string, Forecast>;
  risk: SalinityRisk;
}

/** Loads every station's forecast and the salinity risk for an issue month, then aggregates them per display unit. */
export function useForecastData(month: string, units: Unit[], h: number): {
  data?: ForecastData;
  values?: UnitValues;
  error?: Error;
} {
  const { data, error } = useAsync(async (): Promise<ForecastData> => {
    const [forecasts, risk] = await Promise.all([
      Promise.all(STATIONS.map((s) => api.getForecast({ station: s.id, month }))),
      api.getSalinityRisk({ month }),
    ]);
    return { forecasts: Object.fromEntries(forecasts.map((f) => [f.station, f])), risk };
  }, [month]);

  const values = useMemo(() => {
    if (!data) return undefined;
    const result: UnitValues = {};
    for (const unit of units) {
      result[unit.id] = {
        drought: unitDrought(unit, data.forecasts, h),
        salinity: unitSalinity(unit, data.risk, h),
      };
    }
    return result;
  }, [data, units, h]);

  return { data, values, error };
}
