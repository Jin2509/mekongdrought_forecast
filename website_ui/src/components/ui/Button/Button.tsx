import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary";

interface ButtonStyleProps {
  variant?: ButtonVariant;
  /** Stretch to fill the available width of a flex row. */
  isFullWidth?: boolean;
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleProps;
export type ButtonLinkProps = ComponentProps<typeof Link> & ButtonStyleProps;

const classNameFor = (variant: ButtonVariant, isFullWidth?: boolean, className?: string): string =>
  [styles.button, styles[variant], isFullWidth ? styles.fullWidth : "", className ?? ""].filter(Boolean).join(" ");

export function Button({ variant = "secondary", isFullWidth, className, ...rest }: ButtonProps) {
  return <button type="button" className={classNameFor(variant, isFullWidth, className)} {...rest} />;
}

export function ButtonLink({ variant = "primary", isFullWidth, className, ...rest }: ButtonLinkProps) {
  return <Link className={classNameFor(variant, isFullWidth, className)} {...rest} />;
}
