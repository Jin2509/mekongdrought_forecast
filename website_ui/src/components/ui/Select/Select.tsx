"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { usePopover } from "@/lib/hooks/usePopover";
import styles from "./Select.module.css";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
}

/**
 * Custom listbox instead of the native select, so it looks the same on every OS while keeping full
 * keyboard support and combobox ARIA semantics.
 */
export function Select<T extends string>({ label, value, options, onChange }: SelectProps<T>) {
  const { isOpen, setIsOpen, root } = usePopover();
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setIsOpen(true);
  };

  useEffect(() => {
    if (isOpen) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [isOpen, active]);

  function handleKeyDown(e: KeyboardEvent) {
    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === "Home") { e.preventDefault(); setActive(0); }
    if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChange(options[active].value);
      setIsOpen(false);
    }
    if (e.key === "Tab") setIsOpen(false);
  }

  return (
    <Field label={label} id={`${id}-l`}>
      <div className={styles.select} ref={root}>
        <button
          type="button"
          className={styles.button}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-l`}
          aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
          onClick={() => (isOpen ? setIsOpen(false) : show())}
          onKeyDown={handleKeyDown}
        >
          <span>{current?.label}</span>
          <Icon name="chevronDown" size={16} />
        </button>
        {isOpen && (
          <ul className={styles.listbox} role="listbox" id={`${id}-list`} ref={list} aria-label={label}>
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                data-active={i === active || undefined}
                onPointerEnter={() => setActive(i)}
                onClick={() => {
                  onChange(o.value);
                  setIsOpen(false);
                }}
              >
                <span>{o.label}</span>
                {o.value === value && <Icon name="check" size={16} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}
