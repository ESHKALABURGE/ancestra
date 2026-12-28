# Wild Encounter Tables & Bosses (`content/encounters/`)

**Owner:** Justin (`@justincimafranca10`)

One file for each kind of ground in each region, named after both: `region-2-land.json`. Open ground and wild growth use the land table, and shallow water has its own (`docs/design/world.md` section 6). The choices behind them are in `docs/decisions/2026-12-27-encounter-tables.md`. The boss of the practice world (`D-18`) is here too. The real boss of a season is not: nobody can read it, and it is sealed together with the rest of that season's world (`docs/design/battle.md` section 3.5).

| Field | What it means |
|---|---|
| `sharpness` | How well a wild creature thinks, from 0 to 1 (`docs/design/battle.md` section 2.1). |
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

- **The boss** has a name (`name`), a line on its tile (`tileLine`) and two skills of its own (`ownSkills`) that belong together. It can never be captured. What it is up to is in the file. Do not open it if you want to find out in the game.
- **Its two helpers** can be captured. Their rare skills are ones region 2 has anyway. Nothing in the group is EX.
- **How hard it is:** a good team wins about 1 in 3. In fights played by the computer, three creatures of different classes with common and uncommon skills and careful play won 30 of 100. The boss gains 3 mana each turn (`manaGain`), and everyone else gains 2.
- **After changing it,** run `npm run enemies` to see how hard it has become.
- **It is only for the practice world.** A server that runs a sealed world never uses it, even if the real boss has the same name.
