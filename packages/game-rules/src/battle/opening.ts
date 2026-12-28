/**
 * How long a fight's opening is on the screen, in milliseconds: the creatures arrive, and a sign says who goes first.
 * It is only something to look at and a tap ends it. In a live match nobody pays for it: the clock of the first turn
 * starts when it is over (docs/design/pvp.md 1.1, `beginMatch` in convex/matches.ts).
 */
export const FIGHT_OPENING_MS = 1900;
