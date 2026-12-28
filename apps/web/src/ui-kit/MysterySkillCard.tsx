// Undiscovered skill "?" card (#196, D-75).
// Hides skill name and description while keeping the body-part slot clear (the physical part remains visible on the creature).
import { PART_SLOT_META, type CreaturePartSlot } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export interface MysterySkillCardProps {
  /** Which body-part slot holds this undiscovered skill ("crown" | "eyes" | "arms" | "mantle" | "tail"). */
  part: CreaturePartSlot;
  /** Optional EX indicator if an undiscovered EX variant is marked (still hides name & effect). */
  ex?: boolean;
  /** Compact inline layout for tight battle & PvP draft lists. */
  compact?: boolean;
  /** Optional accessible label override. */
  label?: string;
  className?: string;
}

/**
 * Iconic 16-bit dark-plum & gilded "?" card for undiscovered skills in Battle, PvP Draft, and Collection (D-75).
 * Never accepts or renders hidden skill names or descriptions.
 */
export function MysterySkillCard({
  part,
  ex = false,
  compact = false,
  label,
  className,
}: MysterySkillCardProps) {
  const slot = PART_SLOT_META[part];
  const ariaLabel = label ?? `Undiscovered ${slot.label} skill${ex ? " (EX)" : ""}`;

  return (
    <div
      className={cx("anc-mystery-card", compact && "anc-mystery-card--compact", ex && "anc-mystery-card--ex", className)}
      role="group"
      aria-label={ariaLabel}
      data-part={part}
      data-mystery="true"
    >
      <span className="anc-mystery-card__shimmer" aria-hidden="true" />
      <div className="anc-mystery-card__slot">
        <PixelIcon name={slot.icon} scale={1} className="anc-mystery-card__slot-icon" />
        <span className="anc-mystery-card__slot-name">{slot.label}</span>
        {ex && (
          <span className="anc-mystery-card__ex" aria-hidden="true">
            EX
          </span>
        )}
      </div>
      <div className="anc-mystery-card__seal" aria-hidden="true">
        <span className="anc-mystery-card__q">?</span>
      </div>
      {!compact && <span className="anc-mystery-card__caption">Undiscovered</span>}
    </div>
  );
}
