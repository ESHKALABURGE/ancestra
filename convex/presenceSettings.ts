// How the game knows who is online (card #376), in one place. The rules that use it are in convex/presence.ts.

export const PRESENCE_SETTINGS = {
  /**
   * How often a browser says "still here" while the game is open and on screen. Often enough to notice someone
   * leaving quickly, and seldom enough to stay far inside the free database plan: 120 small writes an hour each.
   */
  signalSeconds: 30,
  /**
   * How long after their last signal a player counts as away. It is two signals and a bit, so one that is lost on
   * a bad connection does not make somebody who is still playing look away.
   */
  awayAfterSeconds: 75,
};
