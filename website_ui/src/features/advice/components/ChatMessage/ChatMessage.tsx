import type { ChatMessageData } from "../../types";
import styles from "./ChatMessage.module.css";

export interface ChatMessageProps {
  message: ChatMessageData;
}

export function ChatMessage({ message }: ChatMessageProps) {
  return (
    <div className={styles.message} data-role={message.role}>
      <p>{message.text}</p>
      {message.sources && message.sources.length > 0 && (
        <ul>{message.sources.map((source, index) => <li key={`${index}-${source.title}`}>{source.title}</li>)}</ul>
      )}
    </div>
  );
}
