---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#365]
replaces: 2026-12-27-step-cost-and-encounter-rate.md (only the 5 quiet moves after a fight); 2026-12-27-six-tile-types.md (only its line that the 5 quiet moves stand)
title: No quiet moves after a fight
summary: A fight can start on the very next step after another one. Every step is only its tile's percentage chance, never a countdown. The number of quiet moves stays a setting, now 0. Full rules in docs/design/world.md section 5.4.
---
## Decision

After a fight, the next step can start another one. Every step is only its tile's chance: 1 in 10 on open ground and shallow water, 1 in 5 in wild growth.

The number of quiet moves stays a single setting. It is now 0.

## Why

Kristian, Justin and Jason agreed it at the [merge review of round #359](../meetings/2026-12-27-merge-review-round-359.md): every chance should be a percentage, and fights back to back should be possible, most of all on tiles with a high chance.

The trade-off is more fights for the same energy. For 100 energy, open ground goes from about 33 fights to about 50, and wild growth from about 50 to about 100. That also makes EX faster. Both are to be checked against the 3-month season (#380).
