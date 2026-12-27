# Wild Encounter Tables & Bosses (`content/encounters/`)

**Owner:** Justin (`@justincimafranca10`)

One file for each kind of ground in each region, named after both: `region-2-land.json`. Open ground and wild growth use the land table, and shallow water has its own (`docs/design/world.md` section 6). The choices behind them are in `docs/decisions/2026-12-27-encounter-tables.md`. Region bosses (`D-18`) will be sealed files here too.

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
