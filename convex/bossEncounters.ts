// The one place the server gets bosses from. Everything else reads BOSS_ENCOUNTERS, through `bossEncounterFor`
// in convex/bossFights.ts, and never a boss file.
//
// The list is empty for now, so no boss fight can be started in the live game. A real boss is written once and
// kept as a sealed file in content/encounters/, with its key in the server's private settings
// (docs/design/battle.md section 3.5). The sealing tool, the key and the unsealing are Kristian's and are not
// built yet. When they are, his unsealing fills this list: one entry for each boss, unsealed, in the shape
// `BossEncounter` in packages/game-rules/src/encounter/boss-encounter.ts. A fight asks for a boss by its id
// (`encounterRef` on the fight, which is the map's `bossRef`, docs/design/world.md section 2.2).
//
// Nothing here is taken on trust. Each entry is checked when a fight asks for it: that it can be used with the
// classes, and that it fits the public limits (packages/game-rules/src/encounter/boss-limits.ts). An entry that
// does not pass is never fought and never stops the server from starting: its fight simply cannot be started.
// So the entries are listed here as whatever the unsealing hands over.
//
// The made-up boss in packages/game-rules/src/placeholders/ must never be shown to a player, so it is never
// listed here. Tests swap this list for made-up bosses instead (see convex/test.bossEncounters.ts).
const BOSS_FILES: unknown[] = [];

export const BOSS_ENCOUNTERS: readonly unknown[] = BOSS_FILES;
