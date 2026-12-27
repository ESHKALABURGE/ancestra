---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#267]
replaces: D-61 (only how the two-turn limit is counted)
title: The two-turn limit in battle is counted afresh each cycle
summary: A cycle ends each time every living creature has had a turn, and the count of turns then starts again. Within a cycle no creature takes a third turn before every living creature has had one, so a much faster creature gains one extra turn in every cycle. Full rules in docs/design/battle.md section 1.2.
---

## Decision

The two-turn limit in battle is counted per cycle, not over the whole battle. A cycle ends each time every living creature has had a turn, and every count then goes back to zero. Within a cycle, no creature may take a third turn before every living creature has had one. A much faster creature therefore gains one extra turn in every cycle, and never more than one.

A skipped turn still counts as a turn taken. Only living creatures are counted: when a creature is defeated the cycle is worked out again without it, and if it was the only creature that had not yet had a turn, the cycle ends at that moment.

This replaces only how the limit in `D-61` is counted. Everything else in `D-61` stands: the speed meter, the tie ladder, and what can change the order during a fight.

Full rules: `docs/design/battle.md` section 1.2.

## Why

Speed should matter all fight long, because the rulebook says a faster creature acts more often over a fight. Counted over the whole battle, a fast creature could get two turns ahead once and then no further, so Speed only mattered at the start. In Jason's rough computer-played fights the fast class won about 43 in 100 under the whole-battle count and about 50 in 100 when counted per cycle.

The trade-off: fights vary more in length, and a fast team gets more turns than a slow one.
