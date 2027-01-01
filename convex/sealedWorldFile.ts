import season from "../content/season/season-1.sealed.json";
import type { SealedFile } from "./sealedFile.ts";

/**
 * The sealed world (#520): the skills, maps, wild creatures and boss of a season that nobody has read. How to make one is in
 * convex/README.md. Nothing here can be read without the key in the server's private settings, and a server uses it only
 * where its setting `SEALED_WORLD` is "on".
 */
export const SEALED_WORLD: SealedFile | null = season as SealedFile;
