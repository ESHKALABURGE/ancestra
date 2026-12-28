/**
 * How creatures move, for everybody. "limbs": the head, arms, cloak and tail move by themselves (docs/design/art-rig.md
 * section 4). "whole": in one piece, with the small bob of docs/decisions/2026-12-27-simple-battle-animation.md.
 * This one word changes it for the whole game.
 */
export const movement: { kind: "limbs" | "whole" } = { kind: "limbs" };
