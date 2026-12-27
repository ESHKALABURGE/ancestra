---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#285]
replaces: 2026-12-27-step-cost-and-encounter-rate.md (only the part that made the chance the same on every tile); D-77 (only the wording that all 15 by 15 tiles are walkable with a chance of an encounter; the sizes stay)
title: Maps have six tile types, and the tile decides how often a fight starts and with which creatures
summary: Open ground, wild growth and shallow water can be walked on; deep water, rock and trees cannot. Wild growth has the same creatures as open ground but more fights. Shallow water is home to Thalune, the water class. Changes one part of 2026-12-27-step-cost-and-encounter-rate.md - the chance of a fight now depends on the tile. Full rules in docs/design/world.md section 6.
---

## Decision

Every tile of a map has one of six types. **Open ground**, **wild growth** and **shallow water** can be walked on. **Deep water**, **rock** and **trees** cannot.

- **Open ground:** a 1 in 10 chance of a fight on each move, as already decided in `2026-12-27-step-cost-and-encounter-rate.md`.
- **Wild growth:** the same creatures, but more fights. It starts at 1 in 5, one setting to tune.
- **Shallow water:** 1 in 10, and the creatures are Thalune, the water class.

This changes one part of `2026-12-27-step-cost-and-encounter-rate.md`: the chance is no longer the same on every tile. The rest of it stands, including the 5 quiet moves and that any tile a player can walk on can start a fight.

The rules every map obeys are in `docs/design/world.md` section 6.3. This adds to version 1, so it merges only once all four have said yes on its pull request.

## Why

Maps where every tile is the same give a player nothing to choose. With tile types, a player can hunt in wild growth, look for water creatures in the shallows, or take the quieter way round.

The trade-off is more to make: each launch map has to be drawn tile by tile, Jasper has more to draw, and Justin writes two encounter tables for each region instead of one.
