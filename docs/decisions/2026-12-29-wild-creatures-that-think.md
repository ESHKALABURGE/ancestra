---
date: 2026-12-29
owner: Justin
status: proposed
issues: [#507]
title: Wild creatures look for their best move, and notice more the further you get
summary: A wild creature no longer rolls between one smart move and a random one. It weighs every move it could make, and how much it notices grows from region to region. The first map stays as easy as it was. Further on, fights are harder.
---

## Decision

- **A wild creature tries every move in its head and takes the best one it sees.** It does not waste a hit on somebody who is nearly down, stun somebody who cannot be stunned, or heal somebody who is healthy, if it notices.
- **Sharpness now says how much it notices**, not how often it is clever. Region 1 has 0.2, region 2 has 0.5, the locked region 0.7 and the practice boss 0.8.
- **Mistakes look like a beginner's:** staying with small skills, missing a weak spot, forgetting its friends.
- **The four styles stay.** A style is what a creature cares about most, and no longer the only thing it can do.
- **It knows only what a player in its place could see.**

Full rules: `docs/design/battle.md` sections 2.1 to 2.3.

In fights played by the computer, with a good team that plays well:

| | Wins in 100 before | Wins in 100 now |
|---|---|---|
| First map, a first creature alone | 80 to 94 | 81 to 95 |
| Region 2, three wild creatures | 89 | 67 |
| The locked region, three wild creatures | 88 | 68 |

This changes how `2026-12-27-encounter-tables.md` and `D-62` describe the smart choice. If the fights further on turn out too hard, sharpness in `content/encounters/` is the one number to lower.

## Why

A creature that is sometimes clever and sometimes random looks broken, not young. Now every move has a reason, and a player who gets further meets creatures that play better, not only creatures with better skills.
