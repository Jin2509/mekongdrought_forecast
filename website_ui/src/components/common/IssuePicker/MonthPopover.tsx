"use client";

import { useEffect, useRef } from "react";
import { AVAILABLE_MONTHS, EVENTS, LATEST_MONTH } from "@/lib/domain/calendar";
import styles from "./IssuePicker.module.css";

const YEARS = [...new Set(AVAILABLE_MONTHS.map((m) => m.slice(0, 4)))].reverse();
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

export function MonthPopover({ value, year, onYear, onPick }: {
  value: string;
  year: string;
  onYear: (y: string) => void;
  onPick: (m: string) => void;
}) {
  const yearList = useRef<HTMLDivElement>(null);

  useEffect(() => {
    yearList.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <div className={styles.pop} role="dialog" aria-label="Chọn tháng phát hành">
      <div className={styles.quick}>
        <button type="button" data-on={value === LATEST_MONTH || undefined} onClick={() => onPick(LATEST_MONTH)}>
          Mới nhất
        </button>
        {EVENTS.map((e) => (
          <button key={e.month} type="button" data-on={value === e.month || undefined} onClick={() => onPick(e.month)}>
            {e.label}
          </button>
        ))}
      </div>
      <div className={styles.grid}>
        <div className={styles.years} ref={yearList} role="group" aria-label="Năm">
          {YEARS.map((y) => (
            <button key={y} type="button" aria-pressed={y === year} onClick={() => onYear(y)}>{y}</button>
          ))}
        </div>
        <div className={styles.months} role="group" aria-label={`Các tháng năm ${year}`}>
          {MONTHS.map((m) => {
            const key = `${year}-${m}`;
            return (
              <button key={m} type="button" disabled={!AVAILABLE_MONTHS.includes(key)}
                      aria-pressed={key === value} onClick={() => onPick(key)}>
                Th {Number(m)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
