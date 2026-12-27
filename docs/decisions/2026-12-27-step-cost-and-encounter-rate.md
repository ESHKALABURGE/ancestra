---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#35]
title: Every step has a 1 in 10 chance of a fight, on any tile
summary: Any tile a player can walk on can start a fight, with a 1 in 10 chance on each move, except a map's entrance and a boss's tile. No fight can start in the 5 moves after one ends. Both are single settings, the same on every map. Kristian proposes 1 energy for about 5 moves; Jasper sets that number in the economy file. Full rules in docs/design/world.md section 5.4.
---

## Decision

Any tile a player can walk on can start a wild fight. There are no special encounter tiles. Each move has a 1 in 10 chance of starting one, except onto a map's entrance or a boss's tile. After any fight, however it ends, no fight can start for the next 5 moves. Both numbers are single settings and are the same on every map. The server rolls the chance and remembers the quiet moves.

The step cost proposed to Jasper stays at 1 energy for about 5 moves (`D-69`). He sets the final number in the economy file (`D-47`). Full rules: `docs/design/world.md` section 5.4.

## Why

Kristian wants the whole world to feel alive, not only marked patches of it. This follows the wording of `D-77`, where map tiles have a chance of an encounter. Walking stays cheap enough to explore and busy enough that something keeps happening.

The trade-offs are that there is no safe path, so the walk to the boss brings about 4 fights, and that 100 energy of walking gives about 33 fights, so EX could be finished in about three days. Both are to be watched in the first playtest.
