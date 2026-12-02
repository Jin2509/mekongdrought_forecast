"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { isMonthInRange } from "@/lib/domain/calendar";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import { ALL_CROPS, DEFAULT_STATION } from "../constants";
import type { AdviceFilterPatch } from "../types";

export interface AdviceParams {
  station: string;
  month: string;
  crop: string;
  update: (patch: AdviceFilterPatch) => void;
  setCrop: (crop: string) => void;
}

/**
 * Province and month live in the URL so the page can be shared; the crop filter is transient state and
 * resets when the province changes, because every province grows a different set of crops.
 */
export function useAdviceParams(): AdviceParams {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const range = useIssueRange();
  const rawStation = searchParams.get("station");
  const rawMonth = searchParams.get("month");
  const station = rawStation && STATION_BY_ID[rawStation] ? rawStation : DEFAULT_STATION;
  const month = isMonthInRange(rawMonth, range) ? rawMonth : range.latest;

  const [filter, setFilter] = useState({ station, crop: ALL_CROPS });
  const crop = filter.station === station ? filter.crop : ALL_CROPS;

  const update = (patch: AdviceFilterPatch) => {
    const next = { station, month, ...patch };
    const query = new URLSearchParams({ station: next.station });
    if (next.month !== range.latest) query.set("month", next.month);
    window.history.replaceState(null, "", `${pathname}?${query}`);
  };

  return { station, month, crop, update, setCrop: (value: string) => setFilter({ station, crop: value }) };
}
