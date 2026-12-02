"use client";

import { useState } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { addMonths } from "@/lib/domain/calendar";
import { useIssueRange } from "@/lib/hooks/useIssueRange";
import { usePopover } from "@/lib/hooks/usePopover";
import { formatMonth } from "@/lib/utils/format";
import { COMMON_LABELS } from "@/locales/vi";
import { MonthPopover } from "./MonthPopover";
import styles from "./IssuePicker.module.css";

export interface IssuePickerProps {
  value: string;
  onChange: (month: string) => void;
  /** Field label; `null` renders the control without a label (used inside the map timeline). */
  label?: string | null;
  /** Open the calendar above the control when it sits at the bottom of the screen. */
  placement?: "down" | "up";
}

/** Issue-month picker: step one month back or forward, or open a calendar to jump to a year or a past event. */
export function IssuePicker({ value, onChange, label = COMMON_LABELS.issueMonth, placement = "down" }: IssuePickerProps) {
  const { isOpen, setIsOpen, root } = usePopover();
  const [year, setYear] = useState(value.slice(0, 4));
  const range = useIssueRange();

  const picker = (
    <div className={styles.picker} ref={root} data-placement={placement}>
      <div className={styles.row}>
        <button type="button" className={styles.step} aria-label={COMMON_LABELS.previousIssueMonth}
                disabled={value <= range.firstIssue} onClick={() => onChange(addMonths(value, -1))}>
          <Icon name="chevronLeft" size={16} />
        </button>
        <button type="button" className={styles.current} aria-expanded={isOpen} aria-haspopup="dialog"
                aria-label={`${COMMON_LABELS.issueMonth} ${formatMonth(value)}, ${COMMON_LABELS.openIssueCalendar}`}
                onClick={() => { setYear(value.slice(0, 4)); setIsOpen(!isOpen); }}>
          <Icon name="calendar" size={15} />
          <span>{formatMonth(value)}</span>
        </button>
        <button type="button" className={styles.step} aria-label={COMMON_LABELS.nextIssueMonth}
                disabled={value >= range.latest} onClick={() => onChange(addMonths(value, 1))}>
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
      {isOpen && (
        <MonthPopover value={value} year={year} onYearChange={setYear}
                      onMonthSelect={(month) => { onChange(month); setIsOpen(false); }} />
      )}
    </div>
  );

  return label === null ? picker : <Field label={label}>{picker}</Field>;
}
