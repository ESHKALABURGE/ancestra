// Elemental class pill badges for the First Six + Wanderyn (docs/design/creatures.md).
import type { HTMLAttributes } from "react";
import { getClassMeta, type CreatureClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export type ClassBadgeSize = "sm" | "md";

export interface ClassBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Class id: "emberoth" | "gravorn" | "thalune" | "zephyrn" | "noctharn" | "briaroth" | "wanderyn". */
  classId: CreatureClassId | string;
  size?: ClassBadgeSize;
  /** Shows the elemental tag beside the class name, e.g. "Emberoth · Fire". Defaults to false. */
  showElement?: boolean;
  /** Shows the 12×12 pixel emblem icon. Defaults to true. */
  showIcon?: boolean;
}

/** Crisp 16-bit elemental class badge with matching pixel emblem and lore colour. */
export function ClassBadge({
  classId,
  size = "md",
  showElement = false,
  showIcon = true,
  className,
  ...rest
}: ClassBadgeProps) {
  const meta = getClassMeta(classId);
  return (
    <span
      className={cx(
        "anc-class-badge",
        `anc-class-badge--${meta.id}`,
        size === "sm" && "anc-class-badge--sm",
        className,
      )}
      data-class-id={meta.id}
      {...rest}
    >
      {showIcon && <PixelIcon name={meta.icon} scale={1} className="anc-class-badge__icon" />}
      <span className="anc-class-badge__name">{meta.name}</span>
      {showElement && <span className="anc-class-badge__element">· {meta.element}</span>}
    </span>
  );
}
