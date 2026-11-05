// Thang màu và nhãn của dữ liệu. Bảng màu đã qua kiểm tra mù màu.
import type { SriLevel } from "@/lib/api/types";

export const CLASS_NAMES = ["Hạn", "Bình thường", "Ẩm"];
export const CLASS_COLORS = ["#c8451b", "#a9aca6", "#2f7fc1"];

export const LEVEL_NAMES: Record<SriLevel, string> = { low: "Thấp", medium: "Trung bình", high: "Cao" };
export const LEVEL_COLORS: Record<SriLevel | "off", string> = {
  low: "#2a9d7c",
  medium: "#d99a1c",
  high: "#d23c2f",
  off: "#d9dcd6",
};

// Thang SPEI (McKee): ≤ −2 cực hạn, ≤ −1,5 hạn nặng, ≤ −1 hạn vừa, < 1 bình thường, ≥ 1 ẩm.
export const SPEI_BINS = [
  { max: -2, label: "Cực hạn", range: "≤ −2", color: "#7a1f12", severity: 4 },
  { max: -1.5, label: "Hạn nặng", range: "≤ −1,5", color: "#c8451b", severity: 3 },
  { max: -1, label: "Hạn vừa", range: "≤ −1", color: "#ee9b3a", severity: 2 },
  { max: 1, label: "Bình thường", range: "−1 đến 1", color: "#fbf7ea", severity: 1 },
  { max: Infinity, label: "Ẩm", range: "≥ 1", color: "#4b9bd5", severity: 0 },
];
export const speiBin = (v: number) => SPEI_BINS.find((b) => (b.max === 1 ? v < 1 : v <= b.max))!;
