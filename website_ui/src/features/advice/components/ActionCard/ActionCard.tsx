import { Icon } from "@/components/ui/Icon";
import type { Action } from "@/lib/api/types";
import { actionPriorityOf } from "@/lib/domain/guards";
import { ACTION_PRIORITY_LABELS } from "@/locales/vi";
import styles from "./ActionCard.module.css";

export interface ActionCardProps {
  action: Action;
}

export function ActionCard({ action }: ActionCardProps) {
  return (
    <article className={styles.action} data-priority={action.priority}>
      <div className={styles.top}>
        <span className={styles.badge}>{ACTION_PRIORITY_LABELS[actionPriorityOf(action.priority)]}</span>
        {action.crop && action.cropName && <span className={styles.tag}>{action.cropName}</span>}
      </div>
      <h3>{action.title}</h3>
      <p className={styles.text}>{action.why}</p>
      {action.explanation && <p className={styles.text}>{action.explanation}</p>}
      {action.sources.length > 0 && (
        <details className={styles.sources}>
          <summary><Icon name="book" size={15} />Nguồn tham khảo ({action.sources.length})</summary>
          <ol>
            {action.sources.map((source, index) => (
              <li key={`${index}-${source.title}`}>
                {source.title} <code>{source.source}</code>{source.note && <span> · {source.note}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}
