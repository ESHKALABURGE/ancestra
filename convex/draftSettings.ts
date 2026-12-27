import type { DraftSettings } from "../packages/game-rules/src/pvp/draft.ts";

// Every number the server uses for the team draft, in one place. The rules that read them are in
// packages/game-rules/src/pvp/draft.ts, and the design is docs/design/pvp.md section 2.5.
// The design gives every number the draft needs, so nothing here is a stand-in.

export const DRAFT_SETTINGS: DraftSettings = {
  /** Each pick has 60 seconds. In 1v1 both players have the same 60 seconds (2.5). */
  pickSeconds: 60,
  /**
   * How each match size is drafted (2.5). 1v1: both pick in secret at the same time. 2v2: A, B, B, A.
   * 3v3: A, B, B, A, A, B. Every size a challenge can name (CHALLENGE_SETTINGS.sizes) needs a line here.
   */
  orders: {
    1: "together",
    2: ["A", "B", "B", "A"],
    3: ["A", "B", "B", "A", "A", "B"],
  },
};
