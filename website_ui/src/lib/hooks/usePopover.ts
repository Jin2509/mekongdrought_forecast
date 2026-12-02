"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export interface Popover<T extends HTMLElement> {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  root: RefObject<T | null>;
}

/** Open/close state for a floating panel: closes on an outside click or Escape and returns focus to the trigger. */
export function usePopover<T extends HTMLElement = HTMLDivElement>(): Popover<T> {
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<T>(null);
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        root.current?.querySelector<HTMLElement>("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);
  return { isOpen, setIsOpen, root };
}
