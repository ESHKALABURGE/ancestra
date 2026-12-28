---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#587]
replaces: 2026-12-27-capture-roll-and-energy-boosts.md (only that a try without boosts costs nothing); 2026-12-28-catching-is-rarer.md (only the word "free", the chances stay); 2026-12-28-the-economy-numbers-stay.md (only that no price changes, this one is added)
title: Every try to catch a creature costs energy, more for new and rare skills
summary: A try is no longer free. It costs 5 energy, plus 5 or 10 for skills the player does not have yet, plus 10 for each rare skill they can see. A skill that is still a "?" always counts the same, so the price never gives it away. The boosts keep their prices and come on top.
---

## Decision

- **No try to catch is free any more.** The energy is spent whether the creature is caught or not. Leaving it is always free.
- **The price is about the creature:** 5 to try, plus 5 if 1 to 3 of its skills are new to the player, or 10 if 4 or 5 are, plus 10 for each rare skill the player can see.
- **New** means that none of the creatures they have now has that skill.
- **A "?" counts as one new skill and nothing more.** Whether it is rare or EX is never in the price or in the reason shown next to it.
- **The boosts stay 15, 30 and 55,** on top of the try. The chances do not change and stay hidden (`D-19`).
- **There is no special price for new players and none for a boss's helpers.**

The amounts are settings in `content/economy.json`, to be tuned after playing. Full rules: `docs/design/capture.md` section 7.

## Why

A free try is always worth pressing, so there was nothing to choose. Now a creature that brings nothing new can be left, and a rare one is worth thinking about. A first catch costs 10 or 15, about as much as one or two fights.

The computer played whole seasons with it (`docs/design/economy.md` section 1.3). Players catch far fewer copies, find almost as many different skills in a month, and breeding opens on the same day. The trade-off is that players with three or six skills get about 15% less play a day, and that somebody who spends all energy on walking cannot catch what they beat last.
