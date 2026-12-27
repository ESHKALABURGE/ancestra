---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#194]
title: A region modifier changes damage dealt only, and the starting region has none
summary: A region modifier makes creatures of one class deal more damage in that region and changes nothing else. Its size is one setting per region, starting at 10%. The starting region has no modifier. The second region favours one class, named in its encounter table. Full rules in docs/design/battle.md section 6.2.
---

## Decision

This fills in `D-76`. A region modifier changes **damage dealt** by creatures of the favoured class in that region, and nothing else: no stat changes, so Speed and turn order are the same everywhere. Its size is one setting per region, starting at 10% more damage dealt and tuned after playing. The starting region carries no modifier. The second region favours one class, which is chosen when that region's encounter table is written and is named there. It does not wait for a region theme. Full rules: `docs/design/battle.md` section 6.2.

## Why

Damage dealt is one dial that a player can understand before a fight. Changing a stat such as Speed would also change who acts how often, and changing damage taken as well would count one advantage twice. Leaving the starting region plain means a new player's first creature is not helped or hurt by luck. The class is chosen with the encounter table and does not wait for a theme: the regions are built plain first and themes are added later, so a theme can be made to fit the class when it arrives.
