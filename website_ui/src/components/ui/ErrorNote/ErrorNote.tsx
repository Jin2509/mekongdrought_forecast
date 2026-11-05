import styles from "./ErrorNote.module.css";

export function ErrorNote({ message }: { message: string }) {
  return <p className={styles.error} role="alert">{message}</p>;
}
