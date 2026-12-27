import type { ChallengeSettings } from "../packages/game-rules/src/pvp/challenge.ts";

// Every number the server uses for challenges and wagers, in one place. The rules that read them are in
// packages/game-rules/src/pvp/challenge.ts, and the design is docs/design/pvp.md section 2.

export const CHALLENGE_SETTINGS: ChallengeSettings = {
  /** A match is 1v1, 2v2 or 3v3 (2.2). */
  sizes: [1, 2, 3],
  /** An offer with no answer after 60 seconds lapses (2.3). */
  offerSeconds: 60,
  /**
   * STAND-IN for the economy file (card #37, Jasper), not a decision. The most one player may wager on one
   * match (2.2, D-35). The amount is Jasper's: it is `energyCosts.pvpWagerCapPerMatch` in the
   * content/economy.json of his open pull request for #37, which is not merged yet, copied here as it stands.
   * When that file is merged, read the amount from it and delete this number.
   *
   * That file counts energy five times larger than the stand-in task rewards in convex/standIns.ts do (a
   * typical day is 500 there and 100 here). So until both are merged, both caps are far looser than he means.
   */
  perMatchCap: 150,
  /**
   * STAND-IN for the economy file (card #37, Jasper), not a decision. The most one player may wager in one
   * day of their own, over all their matches (2.2, D-35, D-78). The amount is Jasper's:
   * `energyCosts.pvpWagerCapPerDay` in the same file, copied here as it stands. When that file is merged,
   * read the amount from it and delete this number.
   *
   * What counts towards it, and from which saved data, is in convex/wagerCaps.ts.
   */
  perDayCap: 300,
};

/**
 * STAND-IN, not a decision. Section 2.1 says only a player who is online can be challenged (D-33), but the
 * game does not yet know who is online: nothing saved says when a player was last here, and that would be new
 * shared data (Kristian's). Until it exists every player counts as online. The cost is small: a challenge to
 * someone who is away gets no answer and lapses after `offerSeconds`, at no cost to anyone (2.3).
 */
export const STAND_IN_EVERYONE_IS_ONLINE = true;
