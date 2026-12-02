"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { Horizon } from "@/lib/api/types";
import { isMonthInRange } from "@/lib/domain/calendar";
import { BoundaryLevel, MapLayer } from "@/lib/domain/enums";
import { isBoundaryLevel, isMapLayer } from "@/lib/domain/guards";
import { unitsFor } from "@/lib/domain/stations";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import type { ForecastParams, UpdateParams } from "../types";

const DEFAULTS: Omit<ForecastParams, "unitId" | "month"> = {
  h: 1,
  layer: MapLayer.Drought,
  level: BoundaryLevel.Legacy,
};

const parseHorizon = (raw: string | null): Horizon => (raw === "2" ? 2 : raw === "3" ? 3 : 1);

/**
 * Reads and writes the forecast view state in the URL. Defaults are omitted from the query string so the
 * plain home URL always shows the latest published issue. `replaceState` avoids filling the history with every click.
 */
export function useForecastParams(): { params: ForecastParams; update: UpdateParams } {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const range = useIssueRange();

  const params = useMemo<ForecastParams>(() => {
    const month = searchParams.get("month");
    const mode = searchParams.get("mode");
    const level = searchParams.get("level");
    const unitId = searchParams.get("unit");
    const boundary = isBoundaryLevel(level) ? level : DEFAULTS.level;
    return {
      month: isMonthInRange(month, range) ? month : range.latest,
      h: parseHorizon(searchParams.get("h")),
      layer: isMapLayer(mode) ? mode : DEFAULTS.layer,
      level: boundary,
      unitId: unitId && unitsFor(boundary).some((u) => u.id === unitId) ? unitId : undefined,
    };
  }, [searchParams, range]);

  const update = useCallback<UpdateParams>(
    (patch) => {
      const next = { ...params, ...patch };
      const query = new URLSearchParams();
      if (next.month !== range.latest) query.set("month", next.month);
      if (next.h !== DEFAULTS.h) query.set("h", String(next.h));
      if (next.layer !== DEFAULTS.layer) query.set("mode", next.layer);
      if (next.level !== DEFAULTS.level) query.set("level", next.level);
      if (next.unitId) query.set("unit", next.unitId);
      const search = query.toString();
      window.history.replaceState(null, "", search ? `${pathname}?${search}` : pathname);
    },
    [params, pathname, range.latest],
  );

  return { params, update };
}
