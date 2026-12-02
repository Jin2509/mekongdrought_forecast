import type { SriParts } from "@/lib/api/types";

/** Names of the four SRI components, as returned in the `labels` field of the salinity-risk API. */
export const SRI_PART_LABELS: Readonly<Record<keyof SriParts, string>> = {
  flow: "Lưu lượng Tân Châu thấp",
  drought: "Hạn tại chỗ (SPEI-3)",
  wind: "Gió chướng",
  tide: "Triều cường",
};

/** Shown wherever SRI is not computed because the target month is in the wet season (June–November). */
export const OFF_SEASON_LABEL = "Ngoài mùa khô";
export const OFF_SEASON_DETAIL_LABEL = "Ngoài mùa khô (tháng 6 đến 11)";
export const LOADING_LABEL = "Đang tải…";
