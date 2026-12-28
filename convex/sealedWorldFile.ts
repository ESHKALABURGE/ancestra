import type { SealedFile } from "./sealedFile.ts";

/**
 * The sealed world (#520): the skills, maps, wild creatures and boss of a season that nobody has read. Null until one is made.
 * To add it: `import season from "../content/season/<name>.sealed.json"`, and put it here. How to make one is in
 * convex/README.md. Nothing here can be read without the key in the server's private settings.
 */
export const SEALED_WORLD: SealedFile | null = null;
