import { ButtonLink } from "@/components/ui/Button";
import { NOT_FOUND_COPY } from "@/locales/vi";
import styles from "./NotFoundView.module.css";

/** Body of the 404 page; kept out of `app/` so the route file stays a thin shell. */
export function NotFoundView() {
  return (
    <div className={styles.page}>
      <p className={styles.code}>404</p>
      <h1>{NOT_FOUND_COPY.title}</h1>
      <p>{NOT_FOUND_COPY.body}</p>
      <ButtonLink href="/">{NOT_FOUND_COPY.action}</ButtonLink>
    </div>
  );
}
