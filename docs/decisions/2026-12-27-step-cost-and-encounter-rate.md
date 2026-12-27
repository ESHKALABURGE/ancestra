---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#35]
title: Each step onto an encounter tile has a 1 in 10 chance of a fight
summary: Each move onto an encounter tile has a 1 in 10 chance of starting a fight, and no fight can start in the 5 moves after one ends. Both are single settings, the same on every map. Kristian proposes 1 energy for about 5 moves; Jasper sets that number in the economy file. Full rules in docs/design/world.md section 5.4.
---

## Decision

Each move onto an encounter tile has a 1 in 10 chance of starting a fight. After any fight, however it ends, no fight can start for the next 5 moves. Both numbers are single settings and are the same on every map. The server rolls the chance and remembers the quiet moves.

The step cost proposed to Jasper stays at 1 energy for about 5 moves (`D-69`). He sets the final number in the economy file (`D-47`). Full rules: `docs/design/world.md` section 5.4.

## Why

Walking should be cheap enough to explore and busy enough that something keeps happening. The trade-off is that a player who only hunts gets about 33 fights from 100 energy, so EX could be finished in about three days. That is to be watched in the first playtest.
