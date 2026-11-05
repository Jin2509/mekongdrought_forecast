"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { isAvailableMonth, LATEST_MONTH } from "@/lib/domain/calendar";
import { type Level, unitsFor } from "@/lib/domain/stations";
import type { ForecastParams } from "../types";

const DEFAULTS = { month: LATEST_MONTH, h: 1, mode: "drought", level: "13" };

/** Trạng thái xem nằm trong URL: gửi liên kết là người nhận thấy đúng tháng, tầm dự báo và tỉnh đó. */
export function useForecastParams() {
  const sp = useSearchParams();
  const pathname = usePathname();

  const params = useMemo<ForecastParams>(() => {
    const m = sp.get("month");
    const h = Number(sp.get("h"));
    const level: Level = sp.get("level") === "6" ? "6" : "13";
    const unit = sp.get("unit");
    return {
      month: isAvailableMonth(m) ? m : LATEST_MONTH,
      h: h === 2 || h === 3 ? h : 1,
      mode: sp.get("mode") === "salinity" ? "salinity" : "drought",
      level,
      unit: unit && unitsFor(level).some((u) => u.id === unit) ? unit : null,
    };
  }, [sp]);

  const update = useCallback(
    (patch: Partial<ForecastParams>) => {
      const next = { ...params, ...patch };
      const qs = new URLSearchParams();
      if (next.month !== DEFAULTS.month) qs.set("month", next.month);
      if (next.h !== DEFAULTS.h) qs.set("h", String(next.h));
      if (next.mode !== DEFAULTS.mode) qs.set("mode", next.mode);
      if (next.level !== DEFAULTS.level) qs.set("level", next.level);
      if (next.unit) qs.set("unit", next.unit);
      const s = qs.toString();
      window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
    },
    [params, pathname],
  );

  return { params, update };
}
