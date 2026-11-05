// Nền chung cho mọi đồ thị: trục và lưới mờ, nét mảnh, chữ dùng màu chữ, màu chỉ để nhận diện chuỗi.
import { fmtNum } from "@/lib/utils/format";

export const INK = "#10272e";
export const INK2 = "#3f5660";
export const INK3 = "#647a83";
export const AXISLINE = "#cdd2cb";
export const BRAND = "#0b5d6b";
const GRIDLINE = "#eceee8";

export const AXIS = {
  axisLine: { lineStyle: { color: AXISLINE } },
  axisTick: { show: false },
  axisLabel: { color: INK3, fontSize: 11 },
};
export const SPLIT = { splitLine: { lineStyle: { color: GRIDLINE } } };
export const GRID = { left: 40, right: 12, top: 36, bottom: 28 };
export const LEGEND = { top: 0, left: 0, itemWidth: 14, itemHeight: 8, textStyle: { color: INK2, fontSize: 12 } };
export const TOOLTIP = {
  backgroundColor: "#fff",
  borderColor: "#e2e5df",
  borderWidth: 1,
  textStyle: { color: INK, fontSize: 12.5 },
  extraCssText: "box-shadow:0 8px 28px rgb(16 39 46 / .16);border-radius:9px;",
};
export const SHADOW_POINTER = { type: "shadow", shadowStyle: { color: "rgba(16,39,46,.05)" } };
export const num2 = (v: unknown) => (v === null || v === undefined ? "—" : fmtNum(Number(v)));
export const axisDecimal = (d: number) => ({ ...AXIS.axisLabel, formatter: (v: number) => fmtNum(v, d) });
