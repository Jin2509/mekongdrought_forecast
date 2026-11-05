import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary";

const cls = (variant: Variant, grow?: boolean, className?: string) =>
  [styles.button, styles[variant], grow ? styles.grow : "", className ?? ""].filter(Boolean).join(" ");

export function Button({ variant = "secondary", grow, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; grow?: boolean }) {
  return <button type="button" className={cls(variant, grow, className)} {...rest} />;
}

export function ButtonLink({ variant = "primary", grow, className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; grow?: boolean }) {
  return <Link className={cls(variant, grow, className)} {...rest} />;
}
