// What one try at a creature costs before any boost, from what the player can see of it.
// The rules are in docs/design/capture.md section 7. The amounts are in content/economy.json (D-47).
//
// The price may never give a "?" away. So a part the player has not discovered comes in here as "unknown" and nothing
// else: whoever calls this cannot even say what is under it, and every "?" counts the same.

/** One part of a creature, as one player sees it: a "?", or a skill they may read. */
export type SeenPart = "unknown" | { rare: boolean; /** No creature the player has now has this skill. */ isNew: boolean };

export interface CapturePriceSettings {
  /** What every try costs, whatever the creature is. Never 0, so no try is free. */
  start: number;
  /** What is added for no new skill, for one, for two, and so on. A "?" counts as a new skill. */
  byNewSkills: readonly number[];
  /** What is added for each rare skill the player can see, whether they have it or not. */
  perRareSkill: number;
}

/** The price of a try without boosts, and the three things the player is told about the creature next to it. */
export interface CapturePrice {
  energy: number;
  /** Skills the player can read and has on none of their creatures. */
  newSkills: number;
  /** Parts that are still a "?". */
  unknownSkills: number;
  /** Rare skills the player can read. One that is new as well is counted in both. */
  rareSkills: number;
}

/** Looks the price of a creature up from its parts. The same parts always give the same price. */
export function capturePrice(parts: readonly SeenPart[], settings: CapturePriceSettings): CapturePrice {
  const seen = parts.filter((part) => part !== "unknown");
  const newSkills = seen.filter((part) => part.isNew).length;
  const rareSkills = seen.filter((part) => part.rare).length;
  const unknownSkills = parts.length - seen.length;
  const forNew = settings.byNewSkills[newSkills + unknownSkills];
  if (forNew === undefined) throw new Error(`There is no price for ${newSkills + unknownSkills} new skills.`);
  return { energy: settings.start + forNew + rareSkills * settings.perRareSkill, newSkills, unknownSkills, rareSkills };
}
