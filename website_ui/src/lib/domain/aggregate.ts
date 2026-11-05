// Gộp kết quả theo đơn vị hiển thị: 1 trạm (13 tỉnh cũ) hoặc trung bình các trạm (6 tỉnh mới).
import type { Forecast, SalinityRisk, SriParts } from "@/lib/api/types";
import { mean } from "@/lib/utils/math";
import { sriLevel } from "./sri";
import type { Unit } from "./stations";

export function unitDrought(unit: Unit, forecasts: Record<string, Forecast>, h: number) {
  const hs = unit.members.flatMap((id) => forecasts[id]?.horizons[h - 1] ?? []);
  if (!hs.length) return null;
  const avg = (f: (x: (typeof hs)[number]) => number) => mean(hs.map(f)) as number;
  return {
    target: hs[0].target,
    q50: avg((x) => x.q50),
    q10: avg((x) => x.q10),
    q90: avg((x) => x.q90),
    probs: {
      drought: avg((x) => x.probs.drought),
      normal: avg((x) => x.probs.normal),
      wet: avg((x) => x.probs.wet),
    },
  };
}

export function unitSalinity(unit: Unit, risk: SalinityRisk, h: number) {
  const rs = unit.members.flatMap((id) => risk.items.find((x) => x.station === id)?.horizons[h - 1] ?? []);
  if (!rs.length) return null;
  const parts = {} as SriParts;
  for (const k of Object.keys(rs[0].parts) as (keyof SriParts)[]) parts[k] = mean(rs.map((r) => r.parts[k])) as number;
  const sri = mean(rs.map((r) => r.sri)) as number;
  return { target: rs[0].target, sri, parts, dry: rs[0].dry, level: sriLevel(sri, rs[0].dry, risk.thresholds) };
}

export type UnitDrought = NonNullable<ReturnType<typeof unitDrought>>;
export type UnitSalinity = NonNullable<ReturnType<typeof unitSalinity>>;
