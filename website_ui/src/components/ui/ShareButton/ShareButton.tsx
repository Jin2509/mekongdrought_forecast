"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useCopyFeedback } from "@/lib/hooks/useCopyFeedback";
import { COMMON_LABELS } from "@/locales/vi";
import styles from "./ShareButton.module.css";

export interface ShareButtonProps {
  label?: string;
  title?: string;
  /** Hide the text label on narrow screens. */
  isCompact?: boolean;
  /** Always show only the icon; `label` becomes the accessible name. */
  isIconOnly?: boolean;
}

/**
 * Shares the exact current view: the URL already holds the month, horizon and selected province.
 * Touch devices get the native share sheet; desktops copy the link instead.
 */
export function ShareButton({ label = COMMON_LABELS.share, title, isCompact = false, isIconOnly = false }: ShareButtonProps) {
  const { isCopied, copy } = useCopyFeedback();

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url, title: title ?? document.title });
      } catch {
        // The user dismissed the share sheet; nothing to report.
      }
      return;
    }
    await copy(url);
  }

  const text = isCopied ? COMMON_LABELS.linkCopied : label;
  const className = isIconOnly ? styles.iconOnly : isCompact ? styles.compact : undefined;
  return (
    <Button className={className} title={isIconOnly ? label : undefined} onClick={handleShare} aria-label={text}>
      <Icon name={isCopied ? "check" : "share"} size={17} />
      {!isIconOnly && <span aria-live="polite">{text}</span>}
    </Button>
  );
}
