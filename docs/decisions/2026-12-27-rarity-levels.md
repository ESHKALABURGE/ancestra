---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#136]
title: Skills have three rarity levels, and the 30 at the top are the rare ones
summary: Every skill is Common, Uncommon or Rare. Each class has 2, 2 and 1 for each body part, so 60, 60 and 30 in all. Only the 30 Rare skills carry the rare mark from D-28, and "ultra-rare" means those same 30.
---

## Decision

Every skill has one of three rarity levels: **Common, Uncommon or Rare**. For each body part a class has 2 Common, 2 Uncommon and 1 Rare skill, which makes 60, 60 and 30 in all.

**Only the 30 Rare skills carry the rare mark** (`D-28`), so the level and the mark are one thing. There is no fourth level: "ultra-rare" in earlier notes means these 30.

The level of all 150 skills is in `docs/design/creatures.md` section 8. Where each level appears is set on each map's encounter table (#67).

## Why

It is easy to understand, and the skills, waiting times and capture levels were already designed around it. One mark in place of two means they can never disagree. The trade-off is that there is no extra-special group above Rare. A fourth level would have needed its own waiting, capture and hatching rules. Marking Uncommon skills as rare too would have made far more creatures very hard to capture, and mutation could then only give Common skills.
