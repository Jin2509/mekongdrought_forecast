"use client";

import { useEffect, useMemo, useRef } from "react";
import { DROUGHT_EVENT_MONTHS, monthsInRange } from "@/lib/domain/calendar";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import { COMMON_LABELS, droughtEventLabel } from "@/locales/vi";
import styles from "./IssuePicker.module.css";

const MONTH_NUMBERS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

export interface MonthPopoverProps {
  value: string;
  year: string;
  onYearChange: (year: string) => void;
  onMonthSelect: (month: string) => void;
}

/** Calendar panel: shortcuts to the latest month and past events, a year list, and the months of that year. */
export function MonthPopover({ value, year, onYearChange, onMonthSelect }: MonthPopoverProps) {
  const yearList = useRef<HTMLDivElement>(null);
  const range = useIssueRange();
  const months = useMemo(() => new Set(monthsInRange(range)), [range]);
  const years = useMemo(() => [...new Set([...months].map((m) => m.slice(0, 4)))].reverse(), [months]);
  const events = DROUGHT_EVENT_MONTHS.filter((month) => months.has(month));

  useEffect(() => {
    yearList.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <div className={styles.pop} role="dialog" aria-label={COMMON_LABELS.pickIssueMonth}>
      <div className={styles.quick}>
        <button type="button" data-on={value === range.latest || undefined} onClick={() => onMonthSelect(range.latest)}>
          {COMMON_LABELS.latest}
        </button>
        {events.map((month) => (
          <button key={month} type="button" data-on={value === month || undefined} onClick={() => onMonthSelect(month)}>
            {droughtEventLabel(month.slice(0, 4))}
          </button>
        ))}
      </div>
      <div className={styles.grid}>
        <div className={styles.years} ref={yearList} role="group" aria-label={COMMON_LABELS.year}>
          {years.map((y) => (
            <button key={y} type="button" aria-pressed={y === year} onClick={() => onYearChange(y)}>{y}</button>
          ))}
        </div>
        <div className={styles.months} role="group" aria-label={`${COMMON_LABELS.monthsOfYear} ${year}`}>
          {MONTH_NUMBERS.map((monthNumber) => {
            const month = `${year}-${monthNumber}`;
            return (
              <button key={monthNumber} type="button" disabled={!months.has(month)}
                      aria-pressed={month === value} onClick={() => onMonthSelect(month)}>
                {COMMON_LABELS.monthShort} {Number(monthNumber)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
