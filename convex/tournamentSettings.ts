import type { TournamentSettings } from "../packages/game-rules/src/pvp/tournament.ts";

// Every number the server uses for the tournament, in one place. The rules that read them are in
// packages/game-rules/src/pvp/tournament.ts, and the design is docs/design/pvp.md section 3.
// The design gives every number the tournament needs, so no number here is a stand-in.
// The match sizes a tournament can name are the sizes of any match: CHALLENGE_SETTINGS.sizes.

export const TOURNAMENT_SETTINGS: TournamentSettings = {
  /** A tournament has two to four entrants (3.1). */
  fewestEntrants: 2,
  mostEntrants: 4,
  /** A win is worth one point (3.1). */
  pointsForWin: 1,
  /** The final is a single match. Best of three is the obvious later change: make this 3 (3.1). */
  finalMatches: 1,
};

/**
 * How many past tournaments are sent in one list, newest first. The design gives no number: they are all kept
 * for good (3.5), and this only changes how long a list is, so it is a plain setting, not a rule.
 */
export const PAST_TOURNAMENTS_SENT = 20;
