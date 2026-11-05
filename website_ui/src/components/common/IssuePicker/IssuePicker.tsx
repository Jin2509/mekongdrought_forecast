"use client";

import { useState } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { addMonths, FIRST_ISSUE_MONTH, LATEST_MONTH } from "@/lib/domain/calendar";
import { usePopover } from "@/lib/hooks/usePopover";
import { fmtMonth } from "@/lib/utils/format";
import { MonthPopover } from "./MonthPopover";
import styles from "./IssuePicker.module.css";

/** Chọn tháng phát hành: lùi/tiến nhanh, hoặc mở lịch để nhảy tới năm và các đợt hạn mặn lớn. */
export function IssuePicker({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const { open, setOpen, root } = usePopover();
  const [year, setYear] = useState(value.slice(0, 4));

  return (
    <Field label="Tháng phát hành">
      <div className={styles.picker} ref={root}>
        <div className={styles.row}>
          <button type="button" className={styles.step} aria-label="Tháng trước" disabled={value <= FIRST_ISSUE_MONTH}
                  onClick={() => onChange(addMonths(value, -1))}>
            <Icon name="chevronLeft" size={16} />
          </button>
          <button type="button" className={styles.current} aria-expanded={open} aria-haspopup="dialog"
                  onClick={() => { setYear(value.slice(0, 4)); setOpen(!open); }}>
            <Icon name="calendar" size={16} />
            <span>{fmtMonth(value)}</span>
          </button>
          <button type="button" className={styles.step} aria-label="Tháng sau" disabled={value >= LATEST_MONTH}
                  onClick={() => onChange(addMonths(value, 1))}>
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
        {open && (
          <MonthPopover value={value} year={year} onYear={setYear}
                        onPick={(m) => { onChange(m); setOpen(false); }} />
        )}
      </div>
    </Field>
  );
}
