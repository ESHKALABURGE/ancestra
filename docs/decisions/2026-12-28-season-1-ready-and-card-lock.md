---
date: 2026-12-28
owner: Justin (proposes), all four confirm
status: proposed
issues: [#508]
replaces: Once all four agree, the rule in CLAUDE.md that every milestone ends with a playtest card and that "Play version 1 together" is the finish line. Also the part of D-02 that says we work towards no date: there is now a target for the opening, and still no deadline.
title: One list says when we are ready for Season 1, and the cards are locked to it
summary: docs/SEASON_1_READY.md lists what must be true before the Season 1 seed runs and before the real game opens (target: 1 January 2027), each line with one owner. Once all four agree, new cards are made only for something Season 1 cannot open without, everything else waits in a backlog, only pull requests with the `v1` label are merged until Season 1 is open, and the rules are frozen before the seed runs. We still play together on the test site, but playing needs no card.
---

## Decision

`docs/SEASON_1_READY.md` is the finish line for version 1. When every line marked Seed is true, the seed generator runs. When the lines marked Opening are true too, Season 1 opens.

- **The target for the opening is 1 January 2027,** and the seed runs before it. If a line is not finished, the date moves and the list does not. There is no long test season first, only a short trial of the practice world on the live site, which never holds up the seed. Season 1 gets small patches all the way through.

- **Every line has one owner.** The play-together cards are gone, because nobody owned them. We still play.
- **The cards are locked** once all four have said "I'm clear" on the pull request for #508. After that, a new card is made only if Season 1 cannot open without it. Everything else is backlog: anyone may add a card, and nobody starts one until Season 1 is open.
- **The `v1` label shows what is on the list.** Every card on it has the label, and so has every pull request for one. Until Season 1 is open, a pull request without the label is not merged.
- **The rules of the game are frozen in two steps,** because the generator needs fixed ground: no new features from the lock, and no change to how fights, creatures, maps or energy prices work between the seed and the opening. After that, patches are normal, and one that touches fights, creatures or maps passes the generator's check first.

**Settled on the pull request instead of in a meeting:** each person's AI checks the list against its own area and proposes what is missing, and each of the four confirms.

## Why

Cards kept being added while others were finished, so nobody could say how far the launch was. The trade-off is that good ideas wait until after launch.
