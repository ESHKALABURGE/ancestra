---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#138]
title: Turn bars are finer, so Speed changes how many turns a creature gets
summary: The full mark of a turn bar goes from 100 to 10,000. Now 10% more Speed gives about 10% more turns, and being slowed by 20% costs about 20% of them. Catching, breeding and the skill effects were checked too and stay as they are.
---

## Decision

- **The full mark of a turn bar is 10,000.** It was 100. Nothing else in the turn order changes (`docs/design/battle.md` section 1).
- **The practice boss makes its smart choice a little more often:** 65% of the time, where it was 50%. Without that, the finer bars would make it too easy. A good team still beats it about 1 time in 3.
- **These were checked and stay as they are:** the catch chances and boosts, the breeding limits, hatch times and mutation chances, the start of sudden death, and how the 13 skill effects work.

## Why

Creatures have a Speed of about 100, so a bar of 100 was full after one or two steps. More Speed never gave an extra turn, which made Speed up and Zephyrn's bonus nearly useless. The smallest slow cost a creature half of its turns, which made every slow far too strong. The design always said that a faster creature acts more often, and now it does.

The trade-off is that the six classes move a little against each other. Evening them out is part of the vote on the Season 1 rules (#507).
