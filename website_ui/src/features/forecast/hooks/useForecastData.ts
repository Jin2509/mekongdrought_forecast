"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import { unitDrought, unitSalinity } from "@/lib/domain/aggregate";
import { STATIONS, type Unit } from "@/lib/domain/stations";
import { useAsync } from "@/lib/hooks/useAsync";
import type { UnitValues } from "../types";

/** Dự báo và nguy cơ mặn của tháng phát hành, gộp theo đơn vị đang hiển thị. */
export function useForecastData(month: string, units: Unit[], h: number) {
  const { data, error } = useAsync(async () => {
    const [fcs, risk] = await Promise.all([
      Promise.all(STATIONS.map((s) => api.getForecast({ station: s.id, month }))),
      api.getSalinityRisk({ month }),
    ]);
    return { forecasts: Object.fromEntries(fcs.map((f) => [f.station, f])), risk };
  }, [month]);

  const values = useMemo(() => {
    if (!data) return null;
    const out: UnitValues = {};
    for (const u of units) out[u.id] = { d: unitDrought(u, data.forecasts, h), s: unitSalinity(u, data.risk, h) };
    return out;
  }, [data, units, h]);

  return { data, values, error };
}
