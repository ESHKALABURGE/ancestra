import type { ChallengeSettings } from "../packages/game-rules/src/pvp/challenge.ts";
import { ENERGY_COSTS } from "./economy";

// Every number the server uses for challenges and wagers, in one place. The rules that read them are in
// packages/game-rules/src/pvp/challenge.ts, and the design is docs/design/pvp.md section 2.

export const CHALLENGE_SETTINGS: ChallengeSettings = {
  /** A match is 1v1, 2v2 or 3v3 (2.2). */
  sizes: [1, 2, 3],
  /** An offer with no answer after 60 seconds lapses (2.3). */
  offerSeconds: 60,
  /** The most one player may wager on one match (2.2, D-35). The amount is Jasper's (content/economy.json). */
  perMatchCap: ENERGY_COSTS.pvpWagerCapPerMatch,
  /**
   * The most one player may wager in one day of their own, over all their matches (2.2, D-35, D-78). Jasper's too.
   * What counts towards it, and from which saved data, is in convex/wagerCaps.ts.
   */
  perDayCap: ENERGY_COSTS.pvpWagerCapPerDay,
};
