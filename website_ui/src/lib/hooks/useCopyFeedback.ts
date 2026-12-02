"use client";

import { useEffect, useState } from "react";

/** How long the "copied" confirmation stays visible, in milliseconds. */
const FEEDBACK_DURATION_MS = 2200;

/** Copies text to the clipboard and reports a short-lived `isCopied` flag for button feedback. */
export function useCopyFeedback(): { isCopied: boolean; copy: (text: string) => Promise<void> } {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), FEEDBACK_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setIsCopied(true);
  };
  return { isCopied, copy };
}
