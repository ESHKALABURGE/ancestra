import type { ChallengeSettings } from "../packages/game-rules/src/pvp/challenge.ts";

// Every number the server uses for challenges and wagers, in one place. The rules that read them are in
// packages/game-rules/src/pvp/challenge.ts, and the design is docs/design/pvp.md section 2.

export const CHALLENGE_SETTINGS: ChallengeSettings = {
  /** A match is 1v1, 2v2 or 3v3 (2.2). */
  sizes: [1, 2, 3],
  /** An offer with no answer after 60 seconds lapses (2.3). */
  offerSeconds: 60,
  /**
   * STAND-IN for card #128 (the wager caps; Jasper sets the amounts, #62 and #37), not a decision.
   * Section 2.2 says a wager can never be more than the per-match cap, but no cap has been set yet.
   * Null means there is none: until then a wager is limited only by what both players have.
   * When the cap is set, read it from the economy file and delete this.
   */
  perMatchCap: null,
};

/**
 * STAND-IN for card #128 (the wager caps), not a decision. What a player has left of the daily wager cap
 * (2.2, D-35). Null means there is no daily cap yet, so nothing is counted. The card that builds the cap
 * works this out for each player from what they have wagered today, and deletes this.
 */
export const STAND_IN_LEFT_OF_DAILY_WAGER_CAP: number | null = null;

/**
 * STAND-IN, not a decision. Section 2.1 says only a player who is online can be challenged (D-33), but the
 * game does not yet know who is online: nothing saved says when a player was last here, and that would be new
 * shared data (Kristian's). Until it exists every player counts as online. The cost is small: a challenge to
 * someone who is away gets no answer and lapses after `offerSeconds`, at no cost to anyone (2.3).
 */
export const STAND_IN_EVERYONE_IS_ONLINE = true;
