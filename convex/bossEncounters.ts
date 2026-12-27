// The bosses that are not sealed, which only tests have. The server gets every boss through `bossEncounterFor` in
// convex/bossFights.ts, and never from here or from a boss file.
//
// The list is empty, and stays empty: a real boss is never written here where it can be read. It is kept as a
// sealed file in content/encounters/ and named in convex/bosses.ts, with its key in the server's private settings
// (docs/design/battle.md section 3.5). When no boss in this list has the name a fight asks for (`encounterRef` on
// the fight, which is the map's `bossRef`, docs/design/world.md section 2.2), `bossEncounterFor` opens the sealed
// one with that name. Inside, it has the shape `BossEncounter` in
// packages/game-rules/src/encounter/boss-encounter.ts.
//
// Nothing here is taken on trust. Each entry is checked when a fight asks for it: that it can be used with the
// classes, and that it fits the public limits (packages/game-rules/src/encounter/boss-limits.ts). An entry that
// does not pass is never fought and never stops the server from starting: its fight simply cannot be started.
// So a boss is taken as whatever the unsealing hands over.
//
// The made-up boss in packages/game-rules/src/placeholders/ must never be shown to a player, so it is never
// listed here. Tests swap this list for made-up bosses instead (see convex/test.bossEncounters.ts).
const BOSS_FILES: unknown[] = [];

export const BOSS_ENCOUNTERS: readonly unknown[] = BOSS_FILES;
