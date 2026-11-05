"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { STATIONS } from "@/lib/domain/stations";
import { useCopyFeedback } from "@/lib/hooks/useCopyFeedback";
import { OBSERVATION_KINDS } from "../../content";
import { useObservationForm } from "../../hooks/useObservationForm";
import styles from "./ObservationForm.module.css";

const PROVINCES = STATIONS.map((s) => ({ value: s.id, label: s.name }));
const KINDS = OBSERVATION_KINDS.map((k) => ({ value: k, label: k }));

/** Website chưa có máy chủ nhận báo cáo: biểu mẫu soạn sẵn nội dung để người dùng chép hoặc chia sẻ đi. */
export function ObservationForm() {
  const { fields, set, report } = useObservationForm();
  const { copied, copy } = useCopyFeedback();

  async function share() {
    try {
      await navigator.share({ text: report });
    } catch {
      // người dùng huỷ
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => e.preventDefault()}>
      <div className={styles.row}>
        <Select label="Tỉnh" value={fields.province} onChange={(v) => set("province", v)} options={PROVINCES} />
        <Select label="Loại nội dung" value={fields.kind} onChange={(v) => set("kind", v)} options={KINDS} />
      </div>
      <div className={styles.row}>
        <label>
          <span>Thời gian quan sát</span>
          <input value={fields.when} onChange={(e) => set("when", e.target.value)} placeholder="Ví dụ: sáng 12/02/2026" />
        </label>
        <label>
          <span>Độ mặn đo được, ‰ (nếu có)</span>
          <input value={fields.salinity} onChange={(e) => set("salinity", e.target.value)} inputMode="decimal" placeholder="Ví dụ: 2,5" />
        </label>
      </div>
      <label>
        <span>Xã, huyện hoặc tên sông, kênh</span>
        <input value={fields.place} onChange={(e) => set("place", e.target.value)} placeholder="Ví dụ: sông Hàm Luông, đoạn qua Mỏ Cày" />
      </label>
      <label>
        <span>Mô tả ngắn</span>
        <textarea rows={4} value={fields.note} onChange={(e) => set("note", e.target.value)} placeholder="Bạn thấy gì, ảnh hưởng ra sao?" />
      </label>
      <p className={styles.note}>
        Biểu mẫu này chỉ soạn sẵn nội dung, chưa tự gửi đi. Hãy chép hoặc chia sẻ cho cán bộ khuyến nông hay nhóm nông dân của bạn.
      </p>
      <div className={styles.actions}>
        <Button variant="primary" onClick={() => copy(report)}>
          <Icon name={copied ? "check" : "copy"} size={17} />
          <span aria-live="polite">{copied ? "Đã chép nội dung" : "Chép nội dung"}</span>
        </Button>
        <span className={styles.shareOnTouch}>
          <Button onClick={share}><Icon name="share" size={17} />Chia sẻ</Button>
        </span>
      </div>
    </form>
  );
}
