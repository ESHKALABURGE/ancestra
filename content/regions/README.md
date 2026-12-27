# World Regions (`content/regions/`)

**Owner:** Kristian (`@kristiankintanar`)

Data definitions for the world (`D-77`, `D-32`): nine themed regions of 3x3 maps, each map 15x15 walkable tiles, including which regions are open at launch, locked regions, and boss gates.

| File | Region |
|---|---|
| `region-1.json` | The middle region, where everyone starts. Open. |
| `region-2.json` | To its left. Open, and holds the boss on its far map. |
| `locked-region.json` | To the right of the start. Opens after that boss and a total level. |

`Region 1`, `Region 2` and `Locked region` are stand-in names until the regions get themes.

Each map says only where its **entrance** is and, if it has one, where its **boss** stands. Every other tile can be walked on and can start a fight. Places are counted from 0, with `x` going right and `y` going down. Run `npm run validate:content` to check a change.
