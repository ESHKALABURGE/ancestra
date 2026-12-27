---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#367, #368]
replaces: 2026-12-27-step-cost-and-encounter-rate.md (only that there is no safe path); 2026-12-27-six-tile-types.md (only that there are six types, and that any tile a player can walk on can start a fight)
title: A seventh tile type, the safe path, where no fight can start
summary: A safe path can be walked on and never starts a fight. Region 1 has a road with gaps, region 2 only broken pieces, and region 3 none. No path may lead all the way from the start to another region, and the content check refuses a map that breaks this. Full rules in docs/design/world.md section 6.
---

## Decision

Maps have a seventh tile type, the **safe path**. A player can walk on it for the same cost as any other tile, and no fight can start there. The other six types stay as they are.

- **Region 1:** a road with gaps. Each early map has a path with short gaps in it, so crossing the region always carries some risk of a fight.
- **Region 2:** broken pieces only.
- **Region 3:** none.

No path may lead all the way from the start to another region without a step that can start a fight. The content check walks every such way and refuses the maps if it finds one.

## Why

Kristian, Justin and Jason agreed at the [merge review of round #359](../meetings/2026-12-27-merge-review-round-359.md) that some maps should have a safe path, most of all the early ones. Kristian chose the road with gaps. It gives a new player a calmer way to go, and makes leaving it a choice.

The trade-off is that walking in region 1 brings fewer fights, and so slower EX for a player who stays on the road. Jasper has one more tile to draw.
