"use client";

import styles from "./Segmented.module.css";

export function Segmented<T extends string>({ label, value, options, onChange, wrap = false }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  wrap?: boolean;
}) {
  return (
    <div className={styles.segmented} role="radiogroup" aria-label={label} data-wrap={wrap || undefined}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
