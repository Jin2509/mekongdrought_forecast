// Định dạng số và tháng theo kiểu Việt Nam.
export const fmtMonth = (m?: string | null) => (m ? `${m.slice(5)}/${m.slice(0, 4)}` : "");
export const fmtNum = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined || Number.isNaN(v) ? "—" : v.toFixed(d).replace(".", ",").replace("-", "−");
export const fmtPct = (v: number) => `${Math.round(v * 100)}%`;
