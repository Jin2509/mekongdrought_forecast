import { Icon } from "@/components/ui/Icon";
import type { Action } from "@/lib/api/types";
import styles from "./ActionCard.module.css";

const PRIORITY: Record<Action["priority"], string> = { 1: "Khẩn", 2: "Nên làm", 3: "Theo dõi" };
const PRIORITY_ICON = { 1: "alert", 2: "drop", 3: "eye" } as const;

export function ActionCard({ action: a }: { action: Action }) {
  return (
    <article className={styles.action} data-priority={a.priority}>
      <div className={styles.top}>
        <span className={styles.badge}><Icon name={PRIORITY_ICON[a.priority]} size={14} />{PRIORITY[a.priority]}</span>
        {a.crop && a.cropName && <span className={styles.tag}>{a.cropName}</span>}
      </div>
      <h3>{a.title}</h3>
      <p className={styles.text}>{a.why}</p>
      {a.explanation && <p className={styles.text}>{a.explanation}</p>}
      {a.sources.length > 0 && (
        <details className={styles.sources}>
          <summary><Icon name="book" size={15} />Nguồn tham khảo ({a.sources.length})</summary>
          <ol>
            {a.sources.map((s) => (
              <li key={s.title}>{s.title} <code>{s.source}</code>{s.note && <span> · {s.note}</span>}</li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}
