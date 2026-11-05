"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { isAvailableMonth, LATEST_MONTH } from "@/lib/domain/calendar";
import { STATION_BY_ID } from "@/lib/domain/stations";

const DEFAULT_STATION = "BT";

/** Tỉnh và tháng nằm trong URL để chia sẻ được; bộ lọc cây/con chỉ là trạng thái tạm. */
export function useAdviceParams() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const rawStation = sp.get("station");
  const rawMonth = sp.get("month");
  const station = rawStation && STATION_BY_ID[rawStation] ? rawStation : DEFAULT_STATION;
  const month = isAvailableMonth(rawMonth) ? rawMonth : LATEST_MONTH;

  const [filter, setFilter] = useState({ station, crop: "all" });
  // Đổi tỉnh thì bỏ lọc cũ, vì mỗi tỉnh có danh sách cây/con khác nhau.
  const crop = filter.station === station ? filter.crop : "all";

  const update = (patch: { station?: string; month?: string }) => {
    const next = { station, month, ...patch };
    const qs = new URLSearchParams({ station: next.station });
    if (next.month !== LATEST_MONTH) qs.set("month", next.month);
    window.history.replaceState(null, "", `${pathname}?${qs}`);
  };

  return { station, month, crop, update, setCrop: (c: string) => setFilter({ station, crop: c }) };
}
