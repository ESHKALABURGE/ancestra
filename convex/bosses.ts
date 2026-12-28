import { internalQuery } from "./_generated/server";
import { sealedFileKey, unseal, type SealedFile } from "./sealedFile.ts";

/** Every sealed boss, by the name a region file uses for it (bossRef). Import its file from content/encounters/ here. */
const SEALED_BOSSES: Record<string, SealedFile> = {};

/** Opens a boss when its fight starts. For server code only: never send what this returns to a browser. */
export async function openBoss(bossRef: string, bosses = SEALED_BOSSES): Promise<unknown> {
  if (!Object.hasOwn(bosses, bossRef)) throw new Error(`There is no boss called "${bossRef}".`);
  return unseal(bosses[bossRef], sealedFileKey());
}

/** Says whether each boss opens with this server's key, and nothing about what is inside. */
export const check = internalQuery({
  args: {},
  handler: async () => {
    const results: Record<string, "opens" | "does not open"> = {};
    for (const bossRef of Object.keys(SEALED_BOSSES)) {
      results[bossRef] = await openBoss(bossRef).then(
        () => "opens" as const,
        () => "does not open" as const,
      );
    }
    return results;
  },
});
