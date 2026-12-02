import styles from "./ErrorNote.module.css";

export interface ErrorNoteProps {
  message: string;
}

export function ErrorNote({ message }: ErrorNoteProps) {
  return <p className={styles.error} role="alert">{message}</p>;
}
