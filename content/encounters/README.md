# Wild Encounter Tables & Bosses (`content/encounters/`)

**Owner:** Justin (`@justincimafranca10`)

One file for each kind of ground in each region, named after both: `region-2-land.json`. Open ground and wild growth use the land table, and shallow water has its own (`docs/design/world.md` section 6). The choices behind them are in `docs/decisions/2026-12-27-encounter-tables.md`. The boss of the practice world (`D-18`) is here too. The real boss of a season is not: nobody can read it, and it is sealed together with the rest of that season's world (`docs/design/battle.md` section 3.5).

| Field | What it means |
|---|---|
| `sharpness` | How often a wild creature makes its smart choice, from 0 to 1. |
| `captureModifier` | Added to the chance of a capture: 0.2 is 20 points easier. |
| `exValue` | The EX points a win gives one gene of each creature on the winning team. |
| `exGenes` | How many of a wild creature's five skills are the EX version. |
| `favouredClassId` | The class the region favours. Every table of the region names the same one. |
| `skillTiers` | Which ordinary skills appear: 1 is common, 2 is uncommon. |
| `rareSkillIds` | Each rare skill that can appear. Every rare skill is in one region only. |
| `mixedPartChance` | The chance that a part comes from another class, so how pure the creatures are. |
| `groupSizes`, `creatures` | How many at once, and which. A `weight` of 2 comes up twice as often as a weight of 1. |

`npm test` checks every table against Jason's real classes.

## The practice boss

`region-2-practice-boss.json` is the boss of region 2 in the practice world. Everyone may read it. It is listed in `convex/bossEncounters.ts`. It has the same shape as a real boss (`BossEncounter` in `packages/game-rules/src/encounter/boss-encounter.ts`) and fits the same public limits.

- **The boss** is an Emberoth that attacks everyone and burns. It can never be captured.
- **Its two helpers** can: a Gravorn that shields and heals, and a Briaroth that slows and stuns. Each carries two rare skills that region 2 has anyway. Nothing in the group is EX.
- **How hard it is:** a good team wins about 1 in 3. In fights played by the computer, three creatures of different classes with common and uncommon skills won 1 in 8 with very simple play, a bit more than half with careful play, and 1 in 3 with a mix of the two. That counts burn and poison in what a wild creature picks (#519); before that it is easier.
- **It is only for the practice world.** A server that runs a sealed world never uses it, even if the real boss has the same name.
