/** Game rules that might change, one setting each (CLAUDE.md, technical rules). */

/**
 * How long a region stays closed to a player who removes the task that kept it open while they stand in it
 * (docs/design/world.md section 3.4). 1 day.
 */
export const REGION_CLOSURE_MS = 24 * 60 * 60 * 1000;

/** A task can only be ticked on the day it was done (D-06). Off: an earlier day can be ticked too. */
export const SAME_DAY_ONLY = true;

/**
 * How many days after the day it was ticked an entry can still be objected to (docs/design/honesty.md section 1).
 * 1 is until the end of the next day. Days are those of the player who ticked it.
 */
export const OBJECTION_DAYS_AFTER = 1;

/**
 * How many of a player's own days the disputed percentage looks back, today included (docs/design/honesty.md
 * section 2).
 */
export const DISPUTED_WINDOW_DAYS = 30;

/** The longest reason or reply a player can write. Not a decision: only there so nobody can fill the feed. */
export const OBJECTION_MAX_LETTERS = 200;

/**
 * How many days a player stays signed in after their last visit. Every visit starts it again. After that the password
 * is asked for once more. 90 is as long as a season.
 */
export const SIGNED_IN_DAYS_AWAY = 90;

/**
 * How many days one sign-in can last in all, however often the player comes. The login service needs such an end. 180 is
 * a whole season, and then the 90 days from above.
 */
export const SIGNED_IN_DAYS_AT_MOST = 180;
