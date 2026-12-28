/**
 * How creatures move. "limbs": the head, arms, cloak and tail move by themselves (docs/design/art-rig.md section 4).
 * "whole": the creature moves in one piece, with the small bob of docs/decisions/2026-12-27-simple-battle-animation.md.
 *
 * STAND-IN: the look is Jasper's, and Jasper has not said yes to "limbs" yet (#587). This one word takes it back.
 */
export const movement: { kind: "limbs" | "whole" } = { kind: "limbs" };
