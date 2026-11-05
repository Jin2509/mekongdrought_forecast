// Lịch dữ liệu: khoảng tháng có thể phát hành dự báo. meta.json do `npm run data` sinh ra.
import meta from "@/data/meta.json";

export const LATEST_MONTH: string = meta.latest;
export const FIRST_ISSUE_MONTH: string = meta.firstIssue;

export function addMonths(m: string, k: number): string {
  const [y, mo] = m.split("-").map(Number);
  const t = y * 12 + (mo - 1) + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export const AVAILABLE_MONTHS: string[] = (() => {
  const out: string[] = [];
  for (let m = FIRST_ISSUE_MONTH; m <= LATEST_MONTH; m = addMonths(m, 1)) out.push(m);
  return out;
})();

export const isAvailableMonth = (m: string | null): m is string =>
  !!m && /^\d{4}-\d{2}$/.test(m) && m >= FIRST_ISSUE_MONTH && m <= LATEST_MONTH;

// Các đợt hạn mặn tham chiếu để chọn nhanh tháng phát hành.
export const EVENTS = [
  { month: "2016-01", label: "Hạn mặn 2016" },
  { month: "2020-01", label: "Hạn mặn 2020" },
  { month: "2024-02", label: "Hạn mặn 2024" },
];
