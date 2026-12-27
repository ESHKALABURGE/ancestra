import { creatureClassSchema, type CreatureClass } from "../packages/contracts/src/index.ts";

// The one place the server gets the list of classes from. Everything else reads CLASSES and never a class file.
//
// The list is empty for now: content/classes/ holds no class yet. When Jason's first class is merged
// (cards #46 and #109), import its file here, the way convex/world.ts imports the regions, and add it:
//   import emberoth from "../content/classes/emberoth.json";
//   const CLASS_FILES: unknown[] = [emberoth];
//
// The made-up classes in packages/game-rules/src/placeholders/ must never be shown to a player, so they are
// never listed here. Tests swap this list for them instead (see convex/test.classes.ts).
const CLASS_FILES: unknown[] = [];

export const CLASSES: CreatureClass[] = CLASS_FILES.map((file) => creatureClassSchema.parse(file));
