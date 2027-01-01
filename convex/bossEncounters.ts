import lockedRegionPracticeBoss from "../content/encounters/locked-region-practice-boss.json";
import region2PracticeBoss from "../content/encounters/region-2-practice-boss.json";

// The bosses that can be read: only those of the practice world, which is no secret (docs/design/battle.md section
// 3.5). The server gets every boss through `bossEncounterFor` in convex/bossFights.ts, and never from here.
//
// A season's real boss is never written here. It is inside the sealed world's own file, and a server that runs the
// sealed world never looks at this list, not even for a boss with the same name (convex/theWorld.ts).
//
// A fight asks for a boss by name (`encounterRef` on the fight, which is the map's `bossRef`, docs/design/world.md
// section 2.2). In the practice world this list comes first. For a name that is not in it, `bossEncounterFor` opens
// the sealed boss with that name, if convex/bosses.ts has one. An entry has the shape `BossEncounter` in
// packages/game-rules/src/encounter/boss-encounter.ts.
//
// Nothing here is taken on trust. Each entry is checked when a fight asks for it: that it can be used with the
// classes, and that it fits the public limits (packages/game-rules/src/encounter/boss-limits.ts). An entry that
// does not pass is never fought and never stops the server from starting: its fight simply cannot be started.
//
// The made-up boss in packages/game-rules/src/placeholders/ must never be shown to a player, so it is never
// listed here. Tests swap this list for made-up bosses instead (see convex/test.bossEncounters.ts).
const BOSS_FILES: unknown[] = [region2PracticeBoss, lockedRegionPracticeBoss];

export const BOSS_ENCOUNTERS: readonly unknown[] = BOSS_FILES;
