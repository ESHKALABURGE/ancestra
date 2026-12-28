/**
 * How creatures move. "limbs": the head, arms, cloak and tail move by themselves (docs/design/art-rig.md section 4).
 * "whole": in one piece, with the small bob of docs/decisions/2026-12-27-simple-battle-animation.md. The test tools can
 * show either, on one device.
 */
export type Movement = "whole" | "limbs";

const KEY = "ancestra.movement";

/** What everybody gets who chose nothing. This one word changes it for the whole game. */
const RULE: Movement = "limbs";

/** What was chosen on this device. Storage can be blocked, and then it is the rule. */
function chosen(): Movement {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "limbs" || saved === "whole" ? saved : RULE;
  } catch {
    return RULE;
  }
}

export const movement: { kind: Movement } = { kind: chosen() };

/** For the test tools: every creature drawn from now on moves like this, on this device. */
export function tryMovement(kind: Movement) {
  movement.kind = kind;
  try {
    localStorage.setItem(KEY, kind);
  } catch {
    // Then it holds until the page is loaded again.
  }
}
