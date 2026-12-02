import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { WAYS } from "../../content";
import { SectionTitle } from "../SectionTitle";
import styles from "./JoinSection.module.css";

export function JoinSection() {
  return (
    <section aria-labelledby="ways-to-join">
      <SectionTitle id="ways-to-join">Ba cách tham gia</SectionTitle>
      <div className={styles.grid}>
        {WAYS.map((w) => (
          <article key={w.title} className={styles.way}>
            <span className={styles.icon}><Icon name={w.icon} size={22} /></span>
            <h3>{w.title}</h3>
            <p>{w.text}</p>
            <Link href={w.href}>{w.cta} <Icon name="arrowRight" size={15} /></Link>
          </article>
        ))}
      </div>
    </section>
  );
}
