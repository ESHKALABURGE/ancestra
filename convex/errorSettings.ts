/** Settings of the saved errors (#511). None of them is a rule of the game. */
export const ERROR_SETTINGS = {
  /** The most kinds of error kept for one player. The oldest makes room, so nobody can fill the database. */
  mostPerPlayer: 50,
  /** The same error again within this many seconds is not counted, so one that keeps coming back writes little. */
  quietSeconds: 60,
  /** The most the private page shows, newest first. */
  mostShown: 100,
};

/**
 * Who may read them: the names they sign in with, with a comma between them. It is a private setting of the server,
 * ERROR_READERS (convex/README.md). Missing means nobody.
 */
export const errorReaders = (): string[] =>
  (process.env.ERROR_READERS ?? "").split(",").map((name) => name.trim()).filter(Boolean);

/**
 * Whether a saved error may name skills and maps: during the trial only (docs/design/season-seed.md section 4).
 * It is a private setting of the server, ERROR_NAMES. Anything but "trial", or nothing at all, leaves them out.
 */
export const errorsMayName = (): boolean => process.env.ERROR_NAMES === "trial";
