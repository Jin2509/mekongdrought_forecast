// Luật khuyến nghị (D5, bản mẫu). Backend Python phải giữ nguyên các điều kiện này.
import { STATION_BY_ID } from "@/lib/domain/stations";
import type { Action, Forecast, SalinityRisk, SriLevel, StationId } from "../types";
import { agri, calMonth } from "./dataset";

const tol = agri.salinity_tolerance;
export const cropName = (c: string) => tol[c]?.name ?? c;
const SRC = {
  tol: (c: string) => ({ title: `Ngưỡng chịu mặn — ${cropName(c)}`, source: "data/external/agri_profile.yaml",
                 note: "giá trị tham khảo, cần đối chiếu khuyến cáo Bộ NN&MT" }),
  season: { title: "Lịch thời vụ lúa ĐBSCL", source: "data/external/agri_profile.yaml · rice_seasons",
            note: "giá trị tham khảo" },
  qcvn: { title: "Nước sinh hoạt: clorua ≤ 250 mg/l", source: "QCVN 01-1:2018/BYT (ghi trong agri_profile.yaml)",
          note: "" },
};
const LEVEL_RANK: Record<SriLevel, number> = { low: 0, medium: 1, high: 2 };

type Draft = Omit<Action, "id" | "cropName" | "explanation">;

export function rules({ station, month, fc, risk }: {
  station: StationId;
  month: string;
  fc: Forecast;
  risk: SalinityRisk["items"][number];
}): Action[] {
  const crops = agri.provinces[station] ?? [];
  const maxLevel = risk.horizons.reduce<SriLevel>((a, r) => (LEVEL_RANK[r.level] > LEVEL_RANK[a] ? r.level : a), "low");
  const pDrought = Math.max(...fc.horizons.map((x) => x.probs.drought));
  const pD2 = fc.horizons[1].probs.drought;
  const pWet = Math.max(...fc.horizons.map((x) => x.probs.wet));
  const m = calMonth(month);
  const lvl = { low: "Thấp", medium: "Trung bình", high: "Cao" }[maxLevel];
  const out: Draft[] = [];
  const add = (a: Draft) => out.push(a);

  if (maxLevel === "high" && crops.includes("durian"))
    add({ priority: 1, crop: "durian", title: "Trữ nước ngọt, dừng tưới khi độ mặn > 0,5‰",
          why: `Nguy cơ mặn ${lvl} trong 3 tháng tới; sầu riêng bắt đầu bị hại ở ${tol.durian.damage}‰.`,
          sources: [SRC.tol("durian")] });
  if (LEVEL_RANK[maxLevel] >= 1 && crops.includes("rice"))
    add({ priority: maxLevel === "high" ? 1 : 2, crop: "rice",
          title: `Vận hành cống ngăn mặn, chỉ lấy nước khi độ mặn < ${tol.rice.min_safe}‰`,
          why: `Nguy cơ mặn ${lvl}; lúa an toàn dưới ${tol.rice.min_safe}‰, bị hại từ ${tol.rice.damage}‰.`,
          sources: [SRC.tol("rice")] });
  if (maxLevel === "high" && STATION_BY_ID[station].coastal)
    add({ priority: 1, crop: "domestic", title: "Trữ nước sinh hoạt cho hộ dân vùng ven biển",
          why: "Nguy cơ mặn Cao tại tỉnh ven biển; nước sinh hoạt yêu cầu clorua ≤ 250 mg/l.",
          sources: [SRC.qcvn] });
  if (pD2 >= 0.5 && (m === 10 || m === 11) && crops.includes("rice"))
    add({ priority: 2, crop: "rice", title: "Xuống giống Đông Xuân sớm để né mặn cuối vụ",
          why: `P(Hạn) ở h2 = ${(pD2 * 100).toFixed(0)}% ≥ 50% và đang tháng ${m}.`,
          sources: [SRC.season] });
  if (pDrought >= 0.4)
    add({ priority: 2, crop: crops[0], title: "Tưới tiết kiệm (ướt khô xen kẽ), nạo vét kênh nội đồng trữ nước",
          why: `Xác suất hạn cao nhất trong 3 tháng tới là ${(pDrought * 100).toFixed(0)}%.`,
          sources: [SRC.season] });
  if (LEVEL_RANK[maxLevel] >= 1 && crops.includes("coconut"))
    add({ priority: 2, crop: "coconut", title: `Không tưới dừa bằng nước mặn > ${tol.coconut.damage}‰`,
          why: `Nguy cơ mặn ${lvl}; dừa an toàn dưới ${tol.coconut.min_safe}‰.`,
          sources: [SRC.tol("coconut")] });
  if (crops.includes("shrimp"))
    add({ priority: 3, crop: "shrimp",
          title: `Theo dõi độ mặn ao nuôi, duy trì ${tol.shrimp.optimal_low}–${tol.shrimp.optimal_high}‰`,
          why: pWet >= 0.4 ? "Khả năng mưa nhiều (ẩm) có thể làm độ mặn ao giảm đột ngột."
                            : "Theo dõi định kỳ cho tôm nước lợ.",
          sources: [SRC.tol("shrimp")] });
  if (!out.length)
    add({ priority: 3, crop: crops[0], title: "Chưa có rủi ro đáng kể — theo dõi bản tin tháng tới",
          why: `Nguy cơ mặn ${lvl}, xác suất hạn ≤ ${(pDrought * 100).toFixed(0)}%.`, sources: [] });

  return out
    .sort((a, b) => a.priority - b.priority)
    .map((a, k) => ({ id: k + 1, ...a, cropName: a.crop ? cropName(a.crop) : "",
                      explanation: null /* sẽ do RAG (D3–D4) sinh, kèm trích dẫn */ }));
}
