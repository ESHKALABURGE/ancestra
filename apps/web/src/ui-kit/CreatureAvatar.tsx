// Ornate Daylight Shrine framed creature portrait avatar for team strips, turn order, PvP draft, and cards.
import { CreatureSprite, type CreatureSpritePart } from "./CreatureSprite";
import { getClassMeta, type CreatureClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export type CreatureAvatarSize = "sm" | "md" | "lg";

export interface CreatureAvatarProps {
  classId: CreatureClassId | string;
  parts?: readonly CreatureSpritePart[];
  facing?: "right" | "left";
  size?: CreatureAvatarSize;
  /** Highlights the portrait with sunlit gold rim (e.g. active turn or selected team member). */
  active?: boolean;
  /** Dims and desaturates defeated creatures in battle. */
  defeated?: boolean;
  /** Shows an EX star gem when the creature has any EX gene (or explicitly flagged). */
  hasEx?: boolean;
  label?: string;
  className?: string;
}

const SIZE_TO_SCALE: Record<CreatureAvatarSize, 1 | 2> = {
  sm: 1,
  md: 1,
  lg: 2,
};

/** Compact framed 16-bit portrait badge wrapping CreatureSprite with class border & status treatment. */
export function CreatureAvatar({
  classId,
  parts = [],
  facing = "right",
  size = "md",
  active = false,
  defeated = false,
  hasEx,
  label,
  className,
}: CreatureAvatarProps) {
  const meta = getClassMeta(classId);
  const showEx = hasEx ?? parts.some((p) => p.ex);

  return (
    <div
      className={cx(
        "anc-creature-avatar",
        `anc-creature-avatar--${size}`,
        `anc-creature-avatar--${meta.id}`,
        active && "anc-creature-avatar--active",
        defeated && "anc-creature-avatar--defeated",
        className,
      )}
      data-class-id={meta.id}
    >
      <div className="anc-creature-avatar__stage">
        <CreatureSprite
          classId={classId}
          parts={parts}
          facing={facing}
          scale={SIZE_TO_SCALE[size]}
          animate="none"
          showShadow={false}
          label={label ?? `${meta.name} portrait`}
          className="anc-creature-avatar__sprite"
        />
      </div>
      {showEx && (
        <span className="anc-creature-avatar__ex" title="Has EX gene" aria-hidden="true">
          <PixelIcon name="sparkle" scale={1} />
        </span>
      )}
    </div>
  );
}
