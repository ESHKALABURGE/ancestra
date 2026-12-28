---
date: 2026-12-28
owner: Justin (proposes), all four confirm
status: proposed
issues: [#508]
replaces: Once all four agree, the rule in CLAUDE.md that every milestone ends with a playtest card and that "Play version 1 together" is the finish line.
title: One list says when we are ready for Season 1, and the cards are locked to it
summary: docs/SEASON_1_READY.md lists what must be true before the Season 1 seed runs, each line with one owner. Once all four agree, new cards are made only for something Season 1 cannot open without, everything else waits in a backlog, and the rules are frozen before the seed runs. We still play together on the test site, but playing needs no card.
---

## Decision

`docs/SEASON_1_READY.md` is the finish line for version 1. When every line in it is true, the seed generator runs and Season 1 can open.

- **Every line has one owner.** The play-together cards are gone, because nobody owned them. We still play.
- **The cards are locked** once all four have said "I'm clear" on the pull request for #508. After that, a new card is made only if Season 1 cannot open without it. Everything else is backlog: anyone may add a card, and nobody starts one until Season 1 is open.
- **The rules of the game are frozen in two steps,** because the generator needs fixed ground: no new features from the lock, and no change to how fights, creatures, maps or energy work once the seed has run.

**Settled on the pull request instead of in a meeting:** each person's AI checks the list against its own area and proposes what is missing, and each of the four confirms.

## Why

Cards kept being added while others were finished, so nobody could say how far the launch was. The trade-off is that good ideas wait until after launch.
