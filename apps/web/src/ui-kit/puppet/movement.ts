/**
 * How creatures move. "whole": in one piece, with the small bob of docs/decisions/2026-12-27-simple-battle-animation.md.
 * That is the rule. "limbs": the head, arms, cloak and tail move by themselves too (docs/design/art-rig.md section 4).
 * Jasper decides whether that becomes the rule (#587). Until then it can only be tried, in the test tools.
 */
export type Movement = "whole" | "limbs";

const KEY = "ancestra.movement";

/** What was chosen on this device. Storage can be blocked, and then it is the rule. */
function chosen(): Movement {
  try {
    return localStorage.getItem(KEY) === "limbs" ? "limbs" : "whole";
  } catch {
    return "whole";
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
