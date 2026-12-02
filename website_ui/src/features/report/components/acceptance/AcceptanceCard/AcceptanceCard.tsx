import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { AcceptanceWeek } from "@/lib/api/types";
import styles from "./AcceptanceCard.module.css";

export interface AcceptanceCardProps {
  week: AcceptanceWeek;
}

/** One milestone of the automated acceptance run: every gate with its measured value and pass or fail. */
export function AcceptanceCard({ week }: AcceptanceCardProps) {
  const passed = week.gates.filter((g) => g.ok).length;
  return (
    <Card
      title={`Mốc ${week.week}: đạt ${passed}/${week.gates.length} cổng`}
      source={`Nguồn: reports/acceptance_${week.week}.json (python -m mekong.acceptance ${week.week})`}
    >
      <ul className={styles.gates}>
        {week.gates.map((g) => (
          <li key={g.name} className={styles.gate} data-ok={g.ok}>
            <Icon name={g.ok ? "check" : "close"} size={14} />
            <span><b>{g.name}: {g.ok ? "đạt" : "không đạt"}</b><span className={styles.detail}>{g.detail}</span></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
