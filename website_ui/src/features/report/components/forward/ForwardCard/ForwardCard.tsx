"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { ForwardHorizon, ForwardReport } from "@/lib/api/types";
import { formatMonth, formatNumber } from "@/lib/utils/format";
import { forwardSkillOption } from "../../../charts/forward";
import type { HorizonReport } from "../../../types";
import styles from "./ForwardCard.module.css";

interface MetricRow {
  label: string;
  hint: string;
  test: (h: HorizonReport) => number | null;
  forward: (f: ForwardHorizon) => number | null;
}

const METRICS: MetricRow[] = [
  { label: "Tương quan SPEI-3", hint: "cao là tốt", test: (h) => h.spei.r, forward: (f) => f.r },
  { label: "RMSE SPEI-3", hint: "thấp là tốt", test: (h) => h.spei.rmse, forward: (f) => f.rmse },
  { label: "Độ phủ khoảng 80%", hint: "chấp nhận 0,7–0,9", test: (h) => h.spei.coverage, forward: (f) => f.coverage },
  { label: "POD (bắt được hạn)", hint: "cao là tốt", test: (h) => h.test.pod, forward: (f) => f.pod },
  { label: "FAR (báo động giả)", hint: "thấp là tốt", test: (h) => h.test.far, forward: (f) => f.far },
  { label: "Balanced accuracy", hint: "trung bình recall ba lớp", test: (h) => h.test.ba, forward: (f) => f.ba },
];

export interface ForwardCardProps {
  forward: ForwardReport;
  horizons: HorizonReport[];
}

export function ForwardCard({ forward, horizons }: ForwardCardProps) {
  const first = forward.issueMonths[0];
  const last = forward.issueMonths[forward.issueMonths.length - 1];
  const sample = forward.horizons[0];
  return (
    <>
      <Card
        title="Bốn cổng kiểm tra trước khi chấm"
        sub={`Chạy lúc ${forward.created.replace("T", " ")}. Tháng phát hành ${formatMonth(first)}–${formatMonth(last)}, SPEI-3 thật đến ${formatMonth(forward.observedUntil)}.`}
        source="Nguồn: reports/forward/forward_results.json (python -m mekong.forecasting.forward)"
      >
        <ul className={styles.gates}>
          {forward.gates.map((g) => (
            <li key={g.name} className={styles.gate} data-ok={g.ok}>
              <Icon name={g.ok ? "check" : "close"} size={14} />
              <span><b>{g.label}: {g.ok ? "đạt" : "không đạt"}</b><span className={styles.detail}>{g.detail}</span></span>
            </li>
          ))}
        </ul>
      </Card>
      <div className={styles.grid}>
        <Card title="Tương quan với SPEI-3 thật: test và sau test" source="Nguồn: reports/test_pred_h*.csv, reports/forward/forward_pred_h*.csv">
          <Chart option={forwardSkillOption(horizons, forward.horizons, "r")} height={250} label="Tương quan SPEI-3 trên tập test và sau tập test" />
        </Card>
        <Card title="RMSE so với SPEI-3 thật: test và sau test" source="Nguồn: reports/test_pred_h*.csv, reports/forward/forward_pred_h*.csv">
          <Chart option={forwardSkillOption(horizons, forward.horizons, "rmse")} height={250} label="RMSE SPEI-3 trên tập test và sau tập test" />
        </Card>
      </div>
      <Card
        title="Độ đo trên tập test và sau tập test"
        sub={sample ? `Sau tập test mỗi tầm có ${sample.n} dòng (${sample.observedMonths} tháng × 13 tỉnh), chỉ ${sample.droughts} dòng hạn thật, nên POD, FAR và BA có độ bất định rất lớn; số liệu SPEI-3 đáng tin hơn.` : undefined}
        source="Nguồn: reports/test_results.json, reports/forward/forward_results.json"
      >
        <div className={styles.wrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Độ đo</th>
                {horizons.map((h) => <th scope="col" key={h.h}>Trước {h.h} tháng<span className={styles.detail}>test → sau test</span></th>)}
              </tr>
            </thead>
            <tbody>
              {METRICS.map((m) => (
                <tr key={m.label}>
                  <th scope="row">{m.label}<span className={styles.detail}>{m.hint}</span></th>
                  {horizons.map((h) => {
                    const f = forward.horizons.find((x) => x.h === h.h);
                    return <td key={h.h}>{formatNumber(m.test(h))} → <b>{f ? formatNumber(m.forward(f)) : "—"}</b></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
