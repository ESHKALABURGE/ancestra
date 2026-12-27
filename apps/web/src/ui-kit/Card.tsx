import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./cx";

export type CardTone = "parchment" | "stone" | "highlight";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  tone?: CardTone;
}

/** Parchment panel with an inked border. With a title it becomes a labelled section. */
export function Card({ title, tone = "parchment", className, children, ...rest }: CardProps) {
  const titleId = useId();
  const hasTitle = title !== undefined && title !== null && title !== false;
  return (
    <section
      className={cx("anc-card", tone !== "parchment" && `anc-card--${tone}`, className)}
      aria-labelledby={hasTitle ? titleId : undefined}
      {...rest}
    >
      {hasTitle && (
        <h2 id={titleId} className="anc-card__title">
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
