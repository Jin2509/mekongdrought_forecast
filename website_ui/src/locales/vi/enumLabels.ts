import {
  ActionPriority, BoundaryLevel, DroughtLevel, ForecastClass, MapLayer, SalinityLevel, WarningOutcome,
} from "@/lib/domain/enums";

export const DROUGHT_LEVEL_LABELS: Readonly<Record<DroughtLevel, string>> = {
  [DroughtLevel.Extreme]: "Cực hạn",
  [DroughtLevel.Severe]: "Hạn nặng",
  [DroughtLevel.Moderate]: "Hạn vừa",
  [DroughtLevel.Normal]: "Bình thường",
  [DroughtLevel.Wet]: "Ẩm",
};

export const DROUGHT_LEVEL_RANGE_LABELS: Readonly<Record<DroughtLevel, string>> = {
  [DroughtLevel.Extreme]: "≤ −2",
  [DroughtLevel.Severe]: "≤ −1,5",
  [DroughtLevel.Moderate]: "≤ −1",
  [DroughtLevel.Normal]: "−1 đến 1",
  [DroughtLevel.Wet]: "≥ 1",
};

export const FORECAST_CLASS_LABELS: Readonly<Record<ForecastClass, string>> = {
  [ForecastClass.Drought]: "Hạn",
  [ForecastClass.Normal]: "Bình thường",
  [ForecastClass.Wet]: "Ẩm",
};

export const SALINITY_LEVEL_LABELS: Readonly<Record<SalinityLevel, string>> = {
  [SalinityLevel.Low]: "Thấp",
  [SalinityLevel.Medium]: "Trung bình",
  [SalinityLevel.High]: "Cao",
};

export const MAP_LAYER_LABELS: Readonly<Record<MapLayer, string>> = {
  [MapLayer.Drought]: "Mức hạn",
  [MapLayer.Salinity]: "Nguy cơ mặn",
};

export const MAP_LAYER_INDEX_LABELS: Readonly<Record<MapLayer, string>> = {
  [MapLayer.Drought]: "SPEI-3",
  [MapLayer.Salinity]: "SRI",
};

export const BOUNDARY_LEVEL_LABELS: Readonly<Record<BoundaryLevel, string>> = {
  [BoundaryLevel.Legacy]: "13 tỉnh cũ",
  [BoundaryLevel.Merged]: "6 tỉnh 2025",
};

export const BOUNDARY_LEVEL_SHORT_LABELS: Readonly<Record<BoundaryLevel, string>> = {
  [BoundaryLevel.Legacy]: "13 tỉnh",
  [BoundaryLevel.Merged]: "6 tỉnh",
};

export const ACTION_PRIORITY_LABELS: Readonly<Record<ActionPriority, string>> = {
  [ActionPriority.Urgent]: "Khẩn",
  [ActionPriority.Recommended]: "Nên làm",
  [ActionPriority.Monitor]: "Theo dõi",
};

export const WARNING_OUTCOME_LABELS: Readonly<Record<WarningOutcome, string>> = {
  [WarningOutcome.Hit]: "Bắt được hạn",
  [WarningOutcome.Miss]: "Bỏ sót hạn",
  [WarningOutcome.FalseAlarm]: "Báo động giả",
  [WarningOutcome.CorrectNegative]: "Không hạn, không báo",
};
