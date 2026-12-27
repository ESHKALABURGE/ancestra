/** Game rules that might change, one setting each (CLAUDE.md, technical rules). */

/** A task can only be ticked on the day it was done (D-06). Off: an earlier day can be ticked too. */
export const SAME_DAY_ONLY = true;

/**
 * How many days after the day it was ticked an entry can still be objected to (docs/design/honesty.md section 1).
 * 1 is until the end of the next day. Days are those of the player who ticked it.
 */
export const OBJECTION_DAYS_AFTER = 1;

/** The longest reason or reply a player can write. Not a decision: only there so nobody can fill the feed. */
export const OBJECTION_MAX_LETTERS = 200;
