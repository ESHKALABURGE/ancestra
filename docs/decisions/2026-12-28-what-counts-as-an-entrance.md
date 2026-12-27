---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#369, #370, #371]
replaces: 2026-12-27-step-cost-and-encounter-rate.md (only that no fight starts on a map's entrance); D-67 (only that a loss always leads to one fixed entrance)
title: Each map has a main entrance and one on every side you can walk in from
summary: The middle tile stays the main entrance, and each side a player can walk in from has one marked tile too. Fast travel and being moved out of a locked region lead to the main one. A loss leads to any of them, picked at random by the server. A fight can start on any entrance. Full rules in docs/design/world.md section 1.1.
---

## Decision

Every map marks its entrances:

- the **main entrance**, which stays the map's middle tile; and
- one **side entrance** on each side where a player can walk in from the next map.

Which one each rule uses:

- **Fast travel** always leads to the main entrance.
- **Being moved out of a region that locked** always leads to the main entrance.
- **After a loss** the player wakes up on any of that map's entrances, the main one included. The server picks it at random.
- **A fight can start on any entrance,** the main one included, by the chance of the tile it is. The boss's tile keeps its own rule: no wild fight starts there.

The world is one big grid, shown one map at a time, and walking off a map's edge leads onto the next map. The game already works this way (`neighbour` in `packages/game-rules/src/walking.ts`), so nothing changes there. Marking an entrance does not limit where a player may cross an edge.

## Why

Most maps have more than one way in, and only the middle tile was marked. The [merge review of round #359](../meetings/2026-12-27-merge-review-round-359.md) asked for every entrance to be marked, and for a loss to lead to one of them at random. One main entrance keeps travelling predictable.

The trade-off is that an entrance is no longer a sure resting place, and that a loss can leave a player further from where they were going, or closer to it.
