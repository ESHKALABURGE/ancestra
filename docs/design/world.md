# World design (`docs/design/world.md`)

**Owner:** Kristian. This note holds the locked design of the world and movement. Each section names the decision and the card that settled it. Anything not here, or marked open, is not decided yet.

Already fixed by the group: the world shape (`D-77`, which replaces `D-31`), and that locked regions open by total level plus a boss (`D-32`).

| Layer | What it is |
|---|---|
| **Universe** | The whole world: 9 by 9 maps, which makes nine regions |
| **Region** | A block of 3 by 3 maps with **one theme** |
| **Map** | 15 by 15 tiles, walked one tile at a time |

## 1. Launch world (`D-66`, from #29)

### 1.1 Layout

Two regions are open at launch, 18 maps in all. The first locked region touches the start.

```text
The nine regions          The maps along the middle row

  .   .   .                region 2       region 1       locked
  2   1   L              [B] [ ] [ ] | [ ] [S] [ ] | [ ] [ ] [ ]
  .   .   .

1 = start region, in the middle of the universe     S = start map
2 = second open region                              B = boss map
L = first locked region        . = closed at launch
```

- **Start:** the middle map of region 1.
- **Inside a region:** all nine maps are open, and a player can walk between any two that touch.
- **Between regions:** one crossing, on the middle row. Region 2 and the locked region are each entered only from region 1.
- **Order:** maps get harder the further they are from the start map. Region 2 is harder than region 1.
- **Room to grow:** the start is in the middle, so later regions can open in any direction.

Each map has one fixed **entrance** tile, set in its region file.

### 1.2 The gate

The locked region opens when a player has **both**:

1. beaten the boss, on a fixed tile in the far map of **region 2**, four maps from the start map; and
2. reached the **total level** for it.

**The level is provisional.** 50 is only a placeholder until Jasper has run the economy simulation. The final number is agreed with Jasper and Justin in #36 and lives in the economy file (`D-47`), so nothing should be built with 50 written into it.

The boss tile stands close to that map's entrance, because a lost boss fight already costs the entry fee and the walk back.

### 1.3 Why this shape

Walking costs energy, so long paths hurt. Starting in the middle keeps both regions close, and putting the locked region beside the start shows every player the goal on day one. Two regions let players feel two themes, and two sets of rules once modifiers exist, without having to fill all nine.

### 1.4 Themes and creatures are separate

- A **region theme** sets the look and mood of its nine maps. Jasper decides how it looks.
- A **creature class** has its own theme, set by Jason (`D-74`).
- A region theme never decides which classes live there, and the two do not have to match. A volcano region does not have to be full of fire creatures.
- The only link is a **region modifier** (`D-76`), which may make one class stronger or weaker in that region. Its rules are Justin's, in `docs/design/battle.md`.

### 1.5 The theme choices

The theme is not decided; the question is in [Kristian's brief](../briefs/kristian.md), Q3. Three regions need a theme for launch: two open, and the locked one.

| Region | A. Philippine-inspired | B. Classic nature | C. Ancestor themed |
|---|---|---|---|
| 1 (start) | Home Barrio: village and fields | Green Meadow: grassland | Hearth Village: the first home |
| 2 (boss) | Storm Ridge: windy cliffs | Frost Peak: snow | Guardian Steps: mountain stairs |
| Locked | Sleeping Volcano | Ember Crater | First Tomb |
| Ideas for later regions | Rice Terraces, Bamboo Forest, Limestone Caves, Mangrove Coast | Quiet Woods, River Valley, Stone Hills, Dry Canyon | Elder Grove, Whispering Marsh, Bone Hills, Sunken Shrine |

**How each could feel:**

- **A. Philippine-inspired:** nipa huts and dirt paths at home, lightning on the ridge, and a smoking volcano visible from the start. Personal to the group.
- **B. Classic nature:** flowers and tall grass, then ice, then lava. Familiar and simple to draw.
- **C. Ancestor themed:** a bonfire where the ancestors settled, and a stairway watched by statues. Mysterious, and closest to the game's name.

A mix is also possible.

## 2. Map and battle hand-off (`D-67`, from #32)

**Needs Justin's yes on running away.** He agreed to the first version on 2026-12-26. Losing and running away were split after the merge meeting on 27 December. `docs/design/battle.md` holds the battle side.

### 2.1 What the player experiences

| How the fight ends | Where the player is | What it costs |
|---|---|---|
| **Win** | Stays on the same tile | Nothing |
| **Lose** | Entrance of the **map** they are on | The walk back |
| **Run away** | Stays on the same tile | Energy: about **twice the cost of one move** |

- **Healing:** creatures heal fully after every fight, however it ends (`D-29`).
- **Losing** takes nothing else. The player keeps everything they own.
- **Running away** is chosen on the player's **own turn**, in place of a move, in **wild and boss fights only**. It gives no capture roll and no EX, and never counts as beating a boss. PvP has its own forfeit rules (Justin's).
- **Not enough energy to run:** the option is not available. The player can still fight on.
- **Interrupted** (app closed or signal lost): the fight is saved and waits. The player must finish it before walking again. If it is still unfinished at their daily reset, it counts as a **loss**, not as running away.

The running cost is an exception to `D-44` (a wild battle costs no energy beyond the steps). Jasper sets the amount in the economy file (`D-47`).

### 2.2 What the map sends

| Field | Meaning |
|---|---|
| `encounterId` | One id for this fight, so it can never be started or paid out twice |
| `playerId` | Who is fighting |
| `regionId`, `mapId`, `tile` | Where it started. The region is needed for its modifier (`D-76`) |
| `kind` | `wild` or `boss` |
| `encounterRef` | Which encounter table or which boss to use |
| `team` | The player's one to three creatures (`D-45`) |

The battle side picks the actual wild creatures from the table, using its own seeded randomness.

**Bosses:** a boss has an entry cost on every attempt (`D-63`, `D-81`). The player sees it and confirms first. The server charges it once, before the fight starts. Resuming an interrupted fight never charges again, and running away does not give it back.

### 2.3 What the battle sends back

| Field | Meaning |
|---|---|
| `encounterId` | The same id |
| `result` | `win`, `loss` or `fled` |
| `endedBy` | `played` or `reset`, so the player can be told why a fight was lost |
| `captured` | Creatures captured, after the capture step is finished |
| `exProgress` | EX progress earned by each creature |

The map uses `result` to place the player: `loss` moves them to the map entrance, while `win` and `fled` leave them where they are. For `fled` it also charges the running cost. For a boss win, it records the win for the region gate.

The server handles both messages. The browser never reports a result.

### 2.4 Checked for abuse

- **Closing the app to dodge a loss:** the fight waits, then counts as a loss.
- **Running away to hunt for rare creatures:** costs energy every time, plus the moves to find the next fight. It is cheaper than losing, so Jasper should check it in the economy simulation.
- **Losing on purpose for a free trip to the entrance:** possible, and close to harmless because it gives no reward and only reaches the same map's entrance.
- **Running from a boss and trying again:** the entry cost is charged again.

### 2.5 To watch when playing

A fight interrupted shortly before a player's reset has very little time to be resumed. If that feels unfair, add a short grace period.
