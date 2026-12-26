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
