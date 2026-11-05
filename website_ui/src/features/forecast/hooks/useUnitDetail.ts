"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import type { Forecast, SalinityRisk } from "@/lib/api/types";
import { unitDrought, unitSalinity } from "@/lib/domain/aggregate";
import { addMonths } from "@/lib/domain/calendar";
import type { Unit } from "@/lib/domain/stations";
import { useAsync } from "@/lib/hooks/useAsync";
import { mean } from "@/lib/utils/math";

export const HIST_MONTHS = 60;

/** Toàn bộ dữ liệu của bảng chi tiết một đơn vị; đơn vị gộp lấy trung bình các trạm thành viên. */
export function useUnitDetail({ unit, month, h, forecasts, risk }: {
  unit: Unit;
  month: string;
  h: number;
  forecasts: Record<string, Forecast>;
  risk: SalinityRisk;
}) {
  const { members } = unit;
  const key = members.join();
  const from = addMonths(month, -HIST_MONTHS + 1);

  const hist = useAsync(
    () => Promise.all(members.map((id) => api.getHistory({ station: id, from, to: month }))),
    [key, month],
  );
  const explain = useAsync(
    () => Promise.all(members.map((id) => api.getExplain({ station: id, h, month }))),
    [key, month, h],
  );

  const fc = useMemo(() => ({
    horizons: [1, 2, 3].map((x) => ({
      h: x,
      ...unitDrought(unit, forecasts, x)!,
      observed: mean(members.map((id) => forecasts[id].horizons[x - 1].observed)),
    })),
  }), [unit, forecasts, members]);

  const spei = useMemo(() => {
    if (!hist.data) return null;
    const h0 = hist.data[0];
    return { months: h0.months, spei3: h0.months.map((_, i) => mean(hist.data!.map((x) => x.spei3[i]))) };
  }, [hist.data]);

  const shap = useMemo(() => {
    if (!explain.data) return null;
    const e0 = explain.data[0];
    const values = e0.values.map((v) => ({
      ...v,
      shap: mean(explain.data!.map((e) => e.values.find((x) => x.feature === v.feature)!.shap)) as number,
      raw: members.length > 1 ? null : v.raw,
    })).sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap));
    return { base: e0.base, prediction: mean(explain.data.map((e) => e.prediction)) as number, values };
  }, [explain.data, members.length]);

  return {
    fc,
    current: fc.horizons[h - 1],
    salinity: unitSalinity(unit, risk, h)!,
    spei,
    shap,
    flow: hist.data?.[0] ?? null,
  };
}
