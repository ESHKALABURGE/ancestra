# Wild Encounter Tables & Bosses (`content/encounters/`)

**Owner:** Justin (`@justincimafranca10`)

One file for each kind of ground in each region, named after both: `region-2-land.json`. Open ground and wild growth use the land table, and shallow water has its own (`docs/design/world.md` section 6). The choices behind them are in `docs/decisions/2026-12-27-encounter-tables.md`. The boss of the practice world (`D-18`) is here too. The real boss of a season is not: nobody can read it, and it is sealed together with the rest of that season's world (`docs/design/battle.md` section 3.5).

| Field | What it means |
|---|---|
| `sharpness` | How well a wild creature thinks, from 0 to 1 (`docs/design/battle.md` section 2.1). |
| `captureModifier` | Added to the chance of a capture: 0.2 is 20 points easier. |
| `exValue` | The EX points a win gives one gene of each creature on the winning team. |
| `exGenes` | How many of a wild creature's four skills are the EX version. |
| `favouredClassId` | The class the region favours. Every table of the region names the same one. |
| `skillTiers` | Which ordinary skills appear: 1 is common, 2 is uncommon. |
| `rareSkillIds` | Each rare skill that can appear, in the order in which they open. Every rare skill is in one region only. They open in steps, at the total levels in `rareSkillSteps` in `content/economy.json`: the first step takes its share from the top of the list, and so on. Every step has one rare skill of each class. |
| `mixedPartChance` | The chance that a part comes from another class, so how pure the creatures are. Low in region 1 and 2, high in region 3 (`docs/decisions/2026-12-29-regions-1-and-2-are-mostly-pure.md`). |
| `homes` | Who lives on each map: its two classes (`classIds`), the ordinary skills at home there (`skillIds`) and the rare skills that hide there (`rareSkillIds`). Every uncommon and every rare skill needs a home (`docs/decisions/2027-01-01-every-map-has-its-own-creatures.md`). |
| `groupSizes`, `creatures` | How many at once, and which. A `weight` of 2 comes up twice as often as a weight of 1. |

`npm test` checks every table against Jason's real classes.

## The practice boss

`region-2-practice-boss.json` is the boss of region 2 in the practice world. Everyone may read it. It is listed in `convex/bossEncounters.ts`. It has the same shape as a real boss (`BossEncounter` in `packages/game-rules/src/encounter/boss-encounter.ts`) and fits the same public limits.

- **The boss** has a name (`name`), a line on its tile (`tileLine`), a picture of its own (`picture`, in `apps/web/public/assets/bosses/`) and four skills of its own (`ownSkills`). It can never be captured. What it is up to is in the file. Do not open it if you want to find out in the game.
- **Its two helpers** can be captured. One is pure rock and one is pure fire, and their rare skills are ones region 2 has anyway. Every skill of theirs is EX, so they glow. They come without EX when they are caught.
- **How hard it is:** a good team wins about 1 in 3, in fights played by the computer (38 of 100). One that only takes the biggest hit each turn wins 2 (`docs/decisions/2026-12-29-a-boss-is-beaten-by-a-plan.md`).
- **After changing it,** run `npm run enemies` to see how hard it has become.
- **It is only for the practice world.** A server that runs a sealed world never uses it, even if the real boss has the same name.
