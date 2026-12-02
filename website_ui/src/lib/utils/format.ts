/** Shared number and date formatting for Vietnamese display, using the vi-VN locale. */

const numberFormats = new Map<number, Intl.NumberFormat>();

function numberFormat(decimals: number): Intl.NumberFormat {
  let format = numberFormats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat("vi-VN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: false,
    });
    numberFormats.set(decimals, format);
  }
  return format;
}

/** "2025-03" → "03/2025". Returns an empty string for a missing month. */
export function formatMonth(month?: string | null): string {
  return month ? `${month.slice(5)}/${month.slice(0, 4)}` : "";
}

/** Fixed decimals with a decimal comma and a true minus sign (U+2212); "—" for missing values. */
export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return numberFormat(decimals).format(value).replace("-", "−");
}

/** A 0–1 share as a whole percentage, e.g. 0.534 → "53%". */
export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}
