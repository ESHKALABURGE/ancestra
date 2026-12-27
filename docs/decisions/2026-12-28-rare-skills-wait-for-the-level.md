---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#366, #455]
title: Wild creatures carry rare skills only once the player has the level
summary: Below the total level for rare creatures, a wild creature carries an ordinary skill of the same class and part where it would have carried a rare one. From that level on, rare skills appear as the encounter tables say. Boss fights are not affected.
---

## Decision

Rare creatures are locked by total level, as the group settled on 27 December (`docs/meetings/2026-12-27-merge-review-round-359.md`). Until a player reaches it, a part that would have carried a rare skill carries an ordinary one of the same class and part. The full rule is in `docs/design/world.md` section 6.2.

Boss fights are not affected: a boss's escorts carry their rare skills by design (`D-63`).

## Why

Region 2 is open from the first day, so without this a new player could meet a rare skill straight away. Changing only the skill keeps the region open and its fights as frequent as before. The trade-off is that region 2 holds nothing rare for a player's first weeks.
