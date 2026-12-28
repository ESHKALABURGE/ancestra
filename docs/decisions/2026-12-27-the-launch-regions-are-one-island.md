---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#286]
replaces: D-66 (only where the locked region sits)
title: The three launch regions are one island, with a volcano
summary: The player wakes up on an island. Region 1 is where they wake up, region 2 is the volcano, and region 3, the locked one, is inside the volcano. Regions 2 and 3 have no grass or trees. Region 3 moves from beside the start to behind region 2.
---
## Decision

The three launch regions are parts of **one island**.

- **Region 1:** where the player wakes up. Beaches, grass and forest.
- **Region 2:** the volcano, with lava in sight. The boss is here, as before.
- **Region 3 (locked):** inside the volcano. It opens after the boss and a total level, as before.

**No grass or trees in regions 2 and 3**, and the land gets hotter the closer you are to the volcano. Only the look changes: the tile types and their rules stay the same.

**Region 3 moves.** It was on the far side of region 1. It now sits behind region 2 and is entered only from there.

The full layout is in [`docs/design/world.md`](../design/world.md) sections 1.1 and 1.5. Jasper decides how it looks.

## Why

Kristian wants the world to be one place that makes sense: wake up on the shore, cross to the volcano, beat what guards it, and go in. That only works if the way inside is at the volcano. Grass and trees do not make sense that close to lava, and a player should feel the volcano coming closer.

The trade-off is a longer walk from the start to region 3, and new players no longer see its gate on day one.

The three earlier ideas (Philippine-inspired, classic nature and ancestor themed) were not chosen.
