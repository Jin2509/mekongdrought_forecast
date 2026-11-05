import type { ChatMessageData } from "../../hooks/useChat";
import styles from "./ChatMessage.module.css";

export function ChatMessage({ message: m }: { message: ChatMessageData }) {
  return (
    <div className={styles.message} data-role={m.role}>
      <p>{m.text}</p>
      {m.sources && m.sources.length > 0 && (
        <ul>{m.sources.map((s) => <li key={s.title}>{s.title}</li>)}</ul>
      )}
    </div>
  );
}
