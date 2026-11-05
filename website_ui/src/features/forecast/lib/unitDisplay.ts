import { LEVEL_COLORS, LEVEL_NAMES, speiBin } from "@/lib/domain/scales";
import { fmtNum, fmtPct } from "@/lib/utils/format";
import type { Mode, UnitValue } from "../types";

/** Màu tô của một đơn vị theo lớp bản đồ đang xem. */
export function unitFill(mode: Mode, v?: UnitValue) {
  if (mode === "drought" && v?.d) return speiBin(v.d.q50).color;
  if (mode === "salinity" && v?.s) return v.s.dry ? LEVEL_COLORS[v.s.level] : LEVEL_COLORS.off;
  return LEVEL_COLORS.off;
}

/** Câu mô tả cho trình đọc màn hình. */
export function describeUnit(name: string, mode: Mode, v?: UnitValue) {
  if (mode === "drought" && v?.d) {
    return `${name}: ${speiBin(v.d.q50).label}, SPEI-3 ${fmtNum(v.d.q50)}, xác suất hạn ${fmtPct(v.d.probs.drought)}`;
  }
  if (mode === "salinity" && v?.s) {
    return `${name}: nguy cơ mặn ${v.s.dry ? LEVEL_NAMES[v.s.level] : "ngoài mùa khô"}`;
  }
  return name;
}
