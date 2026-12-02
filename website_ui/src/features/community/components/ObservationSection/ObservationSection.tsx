import { ObservationForm } from "../ObservationForm";
import { SectionTitle } from "../SectionTitle";
import styles from "./ObservationSection.module.css";

export function ObservationSection() {
  return (
    <section id="report-observation" aria-labelledby="report-observation-title" className={styles.section}>
      <div className={styles.intro}>
        <SectionTitle id="report-observation-title">Báo quan sát và góp ý</SectionTitle>
        <p>Điền những gì bạn biết, không cần đầy đủ. Một số đo độ mặn kèm thời gian và địa điểm đã rất có giá trị để đối chiếu với dự báo.</p>
      </div>
      <ObservationForm />
    </section>
  );
}
