"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { usePopover } from "@/lib/hooks/usePopover";
import styles from "./Select.module.css";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

/** Danh sách chọn tự vẽ thay cho thẻ select của trình duyệt: đồng nhất mọi hệ điều hành, đủ bàn phím và ARIA. */
export function Select<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
}) {
  const { open, setOpen, root } = usePopover();
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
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
      setOpen(false);
    }
    if (e.key === "Tab") setOpen(false);
  }

  return (
    <Field label={label} id={`${id}-l`}>
      <div className={styles.select} ref={root}>
        <button
          type="button"
          className={styles.button}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-l`}
          aria-activedescendant={open ? `${id}-${active}` : undefined}
          onClick={() => (open ? setOpen(false) : show())}
          onKeyDown={onKeyDown}
        >
          <span>{current?.label}</span>
          <Icon name="chevronDown" size={16} />
        </button>
        {open && (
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
                  setOpen(false);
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
