---
date: 2027-01-01
owner: Justin
status: accepted
issues: [#267]
replaces: 2026-12-27-two-turn-limit-counts-per-cycle.md (only what happens when a cycle ends)
title: A fight runs in rounds, and sudden death starts after round 10
summary: A round is over once every creature still standing has had a turn. Burn, poison, healing over time and every effect timer work at that one moment, for everybody together. Every round after the tenth also takes 5%, then 10%, then 15% and so on of everybody's full Health, so no fight goes on for ever. Full rules in docs/design/battle.md sections 1.2, 7.3 and 7.4.
---

## Decision

The cycle of the turn order is shown to players as a round, with its number and where the next one starts. Durations are counted in rounds, and the round an effect lands in counts. At the end of a round, in this order: damage over time, Recovery, sudden death, and every timer goes down by one.

Sudden death starts after round 10. It takes 5% of full Health at the end of round 11 and 5% more in each round after that, from every creature at once, and no shield stops it. If both sides fall together, the side with the larger share of Health left just before wins.

Shield, Provoke, Speed, Empower and Expose last one round more in their files than they lasted turns, because the round they land in now counts. Burn, poison and Recovery keep their number and their total.

## Why

With every timer on its own clock nobody could tell when something would end, and the old sudden death came without a warning. Now there is one moment to look at. The cost is that a creature no longer heals or burns at the start of its own turn, so a creature that acts late in a round has less time to answer a burn.
