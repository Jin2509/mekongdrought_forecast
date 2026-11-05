import type { Unit } from "@/lib/domain/stations";
import type { Mode, UnitValues } from "../types";

const salinityRank = (values: UnitValues, id: string) => {
  const s = values[id]?.s;
  return s?.dry ? s.sri : -Infinity;
};

/** Sắp xếp các tỉnh từ nặng đến nhẹ và lập câu tóm tắt toàn vùng. */
export function summarizeRegion(units: Unit[], values: UnitValues, mode: Mode) {
  const drought = mode === "drought";
  const rows = [...units].sort((a, b) => drought
    ? (values[a.id]?.d?.q50 ?? 0) - (values[b.id]?.d?.q50 ?? 0)
    : salinityRank(values, b.id) - salinityRank(values, a.id));
  const flagged = units.filter((u) => {
    const v = values[u.id];
    return drought ? (v?.d?.q50 ?? 0) <= -1 : v?.s?.dry && v.s.level !== "low";
  }).length;
  const offSeason = !drought && units.every((u) => !values[u.id]?.s?.dry);

  let headline: string;
  if (offSeason) headline = "Ngoài mùa khô, chưa tính nguy cơ mặn";
  else if (flagged === 0) headline = drought ? "Chưa tỉnh nào được dự báo hạn" : "Nguy cơ mặn ở mức thấp toàn vùng";
  else if (drought) headline = `${flagged}/${units.length} tỉnh được dự báo hạn`;
  else headline = `${flagged}/${units.length} tỉnh có nguy cơ mặn từ trung bình trở lên`;

  return { rows, headline };
}
