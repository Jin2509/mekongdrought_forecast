"use client";

import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import styles from "./Segmented.module.css";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Tooltip with extra detail, e.g. the lead time behind a month label. */
  title?: string;
}

export type SegmentedSize = "sm" | "md";

export interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  size?: SegmentedSize;
  /** Give every option the same width and stretch the group to its container. */
  isFullWidth?: boolean;
  /** Let options wrap onto several lines instead of overflowing. */
  shouldWrap?: boolean;
}

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREVIOUS_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

/**
 * Single-choice button group with radio semantics. A sliding thumb follows the checked option; arrow keys
 * move the selection and only the checked option is in the tab order (roving tabindex).
 */
export function Segmented<T extends string>({
  label, value, options, onChange, size = "md", isFullWidth = false, shouldWrap = false,
}: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const checkedIndex = Math.max(0, options.findIndex((o) => o.value === value));

  // Measure the checked button so the thumb also works for options of different widths or wrapped rows.
  useLayoutEffect(() => {
    const node = group.current;
    if (!node) return;
    const place = () => {
      const button = node.querySelectorAll<HTMLButtonElement>("button")[checkedIndex];
      if (!button) return;
      node.style.setProperty("--thumb-x", `${button.offsetLeft}px`);
      node.style.setProperty("--thumb-y", `${button.offsetTop}px`);
      node.style.setProperty("--thumb-w", `${button.offsetWidth}px`);
      node.style.setProperty("--thumb-h", `${button.offsetHeight}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(node);
    return () => observer.disconnect();
  }, [checkedIndex, options.length]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREVIOUS_KEYS.has(event.key) ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (checkedIndex + step + options.length) % options.length;
    onChange(options[next].value);
    group.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  }

  return (
    <div ref={group} className={styles.segmented} role="radiogroup" aria-label={label} data-size={size}
         data-full={isFullWidth || undefined} data-wrap={shouldWrap || undefined}
         style={{ "--count": options.length } as CSSProperties} onKeyDown={handleKeyDown}>
      <span className={styles.thumb} aria-hidden />
      {options.map((option, i) => (
        <button key={option.value} type="button" role="radio" aria-checked={i === checkedIndex}
                tabIndex={i === checkedIndex ? 0 : -1} title={option.title} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
