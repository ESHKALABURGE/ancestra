---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#345]
replaces: D-69 (only the part about which way the arrow buttons walk)
title: Players can walk in eight directions
summary: The world screen has eight arrows, so a player can also walk to the four corner tiles. A corner step costs one move, and works only where two straight steps could make it.
---
## Decision

Players walk in **eight directions**: up, down, left, right and the four corners.

- A corner step costs one move, the same as a straight one.
- It is allowed only when two straight steps could make it, so nobody slips between two blocked tiles or round the crossing between two regions.
- For fast travel, a map that touches at a corner counts as one map away. Otherwise walking there could cost less than travelling.

The full rules are in [`docs/design/world.md`](../design/world.md) sections 5.1 and 5.3.

## Why

Kristian wants the arrows to go all the way round the player. The trade-off is that walking gets cheaper in some directions: a map that touches at a corner is 15 moves away instead of 30. The way from the start to the boss barely changes, from 62 moves to 60.
