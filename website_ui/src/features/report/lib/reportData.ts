import type { Report as ReportDto } from "@/lib/api/types";
import type { Horizon, Report } from "../types";

function toHorizon(value: number): Horizon {
  if (value === 1 || value === 2 || value === 3) return value;
  throw new Error(`Unknown horizon ${value}`);
}

/**
 * Narrows the `/report` response for the page: every lead time must be 1, 2 or 3, so a changed backend contract
 * fails loudly here instead of drawing empty charts.
 */
export function toReport(dto: ReportDto): Report {
  return {
    ...dto,
    search: dto.search.map((s) => ({ ...s, h: toHorizon(s.h) })),
    horizons: dto.horizons.map((h) => ({ ...h, h: toHorizon(h.h) })),
    speiSeries: dto.speiSeries.map((p) => ({ ...p, h: toHorizon(p.h) })),
  };
}
