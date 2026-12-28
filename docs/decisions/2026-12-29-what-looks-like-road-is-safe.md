---
date: 2026-12-29
owner: Justin. It is Kristian's area, and Kristian has not answered yet
status: accepted
issues: [#587]
title: What looks like road is safe
summary: The middle of a crossing is safe path too, and a road is never drawn into a tile that can start a fight. The gaps at the edges of a map stay.
---

## Decision

- Where a road reaches the main entrance of a map, that tile is safe path as well. In region 1 these are five tiles.
- A road is only drawn on safe path. It ends before the tiles at the edge of a map, which can still start a fight.

The full rule is in `docs/design/world.md` section 6.5. The rule of `2026-12-28-safe-path-tile.md` does not change: only a safe path tile is safe, and the gaps stay.

**Justin decided this alone.** The world is Kristian's area. Kristian was asked on #587 and has not answered. A no takes the five tiles back.

## Why

Justin met wild creatures on the road. The game was right by its rules, but it drew the road through the entrances, which counted as open ground. The way from the start to region 2 stays as risky as it was: the calmest way still has a chance of about 6 in 10 of at least one fight.
