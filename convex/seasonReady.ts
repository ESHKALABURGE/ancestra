import { internalQuery } from "./_generated/server";
import { errorReaders, errorsMayName } from "./errorSettings";
import { joining } from "./invites";
import { keptAs } from "./pictures";
import { testingHelpOn } from "./testingHelp";
import { isSealed, openWorld, skillById } from "./theWorld";

/**
 * Everything that still has to change before a season can open on this server, in plain words, and an empty list when
 * nothing has to. It says nothing about what is inside the sealed world.
 * Only from the dashboard or the command line: npx convex run seasonReady:check
 */
export const check = internalQuery({
  args: {},
  handler: async (ctx): Promise<string[]> => {
    const left: string[] = [];
    if (!isSealed()) left.push("It still runs the practice world. Set SEALED_WORLD to on.");
    const opens = await openWorld().then(
      () => true,
      () => false,
    );
    if (!opens) left.push("The sealed world does not open. Is BOSS_FILE_KEY the key it was sealed with?");
    if (opens && isSealed()) {
      const names = [...skillById().values()].flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
      const kept = await Promise.all(names.map((name) => keptAs(ctx, name)));
      const missing = kept.filter((row) => row === null).length;
      if (missing > 0) left.push(`${missing} of ${names.length} secret pictures are missing.`);
    }
    if (testingHelpOn()) left.push("The test tools are on. Take TESTING_HELP away.");
    if (errorsMayName()) left.push("Saved errors may name skills and maps. Take ERROR_NAMES away.");
    if (joining() === "everyone") left.push("Anybody can join. Set INVITE_CODE to a code of your own.");
    if (joining() === "closed") left.push("Nobody can join. Set INVITE_CODE, 12 characters or more.");
    if (errorReaders().length === 0) left.push("Nobody can read the errors players run into. Set ERROR_READERS.");
    if (await ctx.db.query("players").first()) left.push("There are players from before. Save a backup, then empty the database.");
    return left;
  },
});
