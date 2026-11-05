"use client";

import { useEffect, useState } from "react";

/** Chép chữ vào clipboard và báo "đã chép" trong vài giây. */
export function useCopyFeedback() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };
  return { copied, copy };
}
