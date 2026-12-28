# World Regions (`content/regions/`)

**Owner:** Kristian (`@kristiankintanar`)

Data definitions for the world (`D-77`, `D-32`): nine themed regions of 3x3 maps, each map 15x15 tiles, including which regions are open at launch, locked regions, and boss gates.

| File | Name | Region |
|---|---|---|
| `region-1.json` | Wakeshore | Where everyone wakes up, in the middle of the world. Open. |
| `region-2.json` | Cinderback | The volcano, to its left. Open, and holds the boss on its far map. |
| `locked-region.json` | Underglow | Inside the volcano. It sits above Cinderback, and opens after that boss and a total level. |

The three are one island ([docs/design/world.md](../../docs/design/world.md) section 1.5). The name a player sees is the `label` in each file. The ids and file names keep their old form, because saved data uses them.

Each map says where its entrances are, where its **boss** stands if it has one, and what every one of its **tiles** is. Places are counted from 0, with `x` going right and `y` going down.

- `entrance` is the **main entrance**, the middle tile.
- `sideEntrances` lists one more tile for each side where a player can walk in from the next map: top, right, bottom, left, leaving out a side with no way in. It is always across from the marked tile of the map next to it. What each is used for is in [docs/design/world.md](../../docs/design/world.md) section 1.1.

`tiles` is the map drawn with characters: 15 rows from top to bottom, 15 characters in each.

| Character | Tile |
|---|---|
| `.` | Open ground |
| `*` | Wild growth |
| `~` | Shallow water |
| `+` | Safe path |
| `=` | Deep water |
| `#` | Rock |
| `T` | Trees |

What each type does is in [docs/design/world.md](../../docs/design/world.md) section 6, and in code in one list, `TILE_TYPES` in `packages/contracts/src/world.ts`. Run `npm run validate:content` to check a change. It also checks the rules every map obeys, and says which map and which tile breaks one.
