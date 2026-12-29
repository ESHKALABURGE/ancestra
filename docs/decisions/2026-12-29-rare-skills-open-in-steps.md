---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#597]
replaces: 2026-12-27-total-level-unlocks.md (only the levels 40, 60 and 100, and that all rare skills of a region open at once) and 2026-12-28-rare-skills-wait-for-the-level.md (only that all rare skills open at one level)
title: Rare skills open in steps, one for every class each time
summary: Breeding opens at total level 25, region 3 at 60 with the boss. The rare skills of region 2 open six at a time at 35 and 55, those of region 3 at 60, 80 and 100. Every step has one rare skill of each class, fixed for the season and the same for every player. Nothing opens by date.
---

## Decision

- **Breeding opens at total level 25,** not 40.
- **The rare skills of region 2 open in two steps of six,** at total level 35 and 55. Until now all twelve opened at 60.
- **Region 3 opens at total level 60 and with a win over the boss,** not at 100.
- **The rare skills of region 3 open in three steps of six,** at 60, 80 and 100. Until now all eighteen came at once.
- **Every step has one rare skill of each class.** Which one is fixed for the season and the same for every player.
- **Nothing opens by date.** Whoever logs less gets there later.

Full rules: `docs/design/economy.md` section 4 and `docs/design/world.md` section 6.2.

Justin decided this alone, during Season 0. The other three have not been asked.

## Why

In a season played by the computer, somebody with three real-life skills went 38 days in a row with nothing new. With these steps it is 24. Smaller steps also mean that there is always a next one in sight. The trade-off is that a player with six skills still has everything open after about three weeks, and that somebody with one skill never sees region 3.
