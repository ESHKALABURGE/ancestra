---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#137, #507]
title: The XP, energy and price numbers stay as they are
summary: The computer played whole seasons with the real tasks, quests and prices. No price is a trap, a busy player who fights for half an hour a day keeps up, and the unlock levels fit the group's timeline for three and four skills. So no number that a player feels has changed.
---

## Decision

- **No XP, energy, price or unlock level changes.** Only two notes in `content/economy.json` are put right.
- **The energy prices are ready for the season world.** They are walking 1, running away 2, fast travel 5 a map, boosts 15, 30 and 55, an egg 50, a boss fight 75, and wagers of up to 100 a match and 250 a day.
- **They are looked at once more in the tuning round (#507),** together with what we notice while playing.
- **The days on which things open are corrected in the design note.** The first check paid weekly and monthly tasks too late. Breeding, rare creatures and region 3 open 1 to 5 days sooner than it said.

What was measured is in `docs/design/economy.md` sections 1.2, 3.11 and 4.

## Why

The worry was 42 fights a day for somebody with three skills. That only happens when they earn the full 345 energy and spend all of it on walking. On an ordinary day they earn about 260. With eggs, boosts and the boss it comes to about 17 fights, or 11 if they stop after half an hour.

The trade-off is that somebody with two skills reaches region 3 only near the end of the season, and somebody with one skill not at all. The unlock levels can still be lowered after the season has started, which is kinder than raising them.
