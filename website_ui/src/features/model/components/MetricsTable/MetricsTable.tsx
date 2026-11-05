import { Card } from "@/components/ui/Card";
import type { Metrics } from "@/lib/api/types";
import { fmtNum } from "@/lib/utils/format";
import styles from "./MetricsTable.module.css";

export function MetricsTable({ metrics }: { metrics: Metrics }) {
  return (
    <Card title="Bảng số liệu">
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Dự báo trước</th>
              {metrics.classes.map((c) => <th scope="col" key={c}>Recall {c}</th>)}
              <th scope="col">Balanced acc.</th>
            </tr>
          </thead>
          <tbody>
            {metrics.horizons.map((h) => (
              <tr key={h.h}>
                <th scope="row">{h.h} tháng</th>
                {h.recall.map((r, i) => <td key={i}>{fmtNum(r)}</td>)}
                <td><b>{fmtNum(h.balanced_accuracy)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
