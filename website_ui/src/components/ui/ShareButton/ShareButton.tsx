"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useCopyFeedback } from "@/lib/hooks/useCopyFeedback";
import styles from "./ShareButton.module.css";

/** Chia sẻ đúng trạng thái đang xem: URL đã chứa tháng, tầm dự báo và tỉnh đang chọn. */
export function ShareButton({ label = "Chia sẻ", title, compact = false }: { label?: string; title?: string; compact?: boolean }) {
  const { copied, copy } = useCopyFeedback();

  async function share() {
    const url = window.location.href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url, title: title ?? document.title });
      } catch {
        // người dùng huỷ
      }
      return;
    }
    await copy(url);
  }

  return (
    <Button className={compact ? styles.compact : undefined} onClick={share} aria-label={copied ? "Đã chép liên kết" : label}>
      <Icon name={copied ? "check" : "share"} size={17} />
      <span aria-live="polite">{copied ? "Đã chép liên kết" : label}</span>
    </Button>
  );
}
