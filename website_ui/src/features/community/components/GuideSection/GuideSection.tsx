import { ScaleList, type ScaleItem } from "../ScaleList";
import {
  DROUGHT_LEVEL_COLORS, DROUGHT_LEVEL_THRESHOLDS, SALINITY_LEVEL_COLORS, SALINITY_LEVELS_DESCENDING,
} from "@/lib/domain/scales";
import { DROUGHT_LEVEL_LABELS, DROUGHT_LEVEL_RANGE_LABELS, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import { SectionTitle } from "../SectionTitle";
import styles from "./GuideSection.module.css";

const DROUGHT_SCALE: ScaleItem[] = DROUGHT_LEVEL_THRESHOLDS.map(({ level }) => ({
  color: DROUGHT_LEVEL_COLORS[level],
  label: DROUGHT_LEVEL_LABELS[level],
  note: DROUGHT_LEVEL_RANGE_LABELS[level],
}));
const SALINITY_SCALE: ScaleItem[] = SALINITY_LEVELS_DESCENDING.map((level) => ({
  color: SALINITY_LEVEL_COLORS[level],
  label: SALINITY_LEVEL_LABELS[level],
}));

export function GuideSection() {
  return (
    <section aria-labelledby="reading-the-data">
      <SectionTitle id="reading-the-data">Cách đọc số liệu</SectionTitle>
      <div className={styles.grid}>
        <article className={styles.panel}>
          <h3>Mức hạn (SPEI-3)</h3>
          <p>So lượng mưa trừ bốc thoát hơi của 3 tháng gần nhất với cùng kỳ nhiều năm. Số càng âm càng hạn.</p>
          <div className={styles.scale}><ScaleList items={DROUGHT_SCALE} /></div>
        </article>
        <article className={styles.panel}>
          <h3>Nguy cơ mặn (SRI)</h3>
          <p>Gộp bốn yếu tố: lưu lượng sông Tiền thấp, hạn tại chỗ, gió chướng và triều cường. Vùng ven biển được tính nặng gấp đôi nội đồng. Chỉ tính trong mùa khô, từ tháng 12 đến tháng 5.</p>
          <div className={styles.scale}><ScaleList items={SALINITY_SCALE} /></div>
        </article>
        <article className={styles.panel}>
          <h3>Tháng phát hành và tháng dự báo</h3>
          <p>Tháng phát hành là lúc bản tin được lập. Từ đó mô hình nhìn trước 1 đến 3 tháng. Chọn một đợt hạn cũ như 2016 để xem lại diễn biến lịch sử.</p>
          <h3 className={styles.gap}>13 tỉnh cũ và 6 tỉnh mới</h3>
          <p>Sau sáp nhập năm 2025, số liệu 6 tỉnh, thành là trung bình các tỉnh cũ thuộc về nó. Tây Ninh mới chỉ có dữ liệu phần Long An cũ.</p>
        </article>
      </div>
    </section>
  );
}
