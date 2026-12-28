---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#507]
title: A card shows what the creature really does
summary: The damage on a creature's card is counted with that creature's own Attack, so a pure Emberoth shows higher numbers than another creature with the same skill. Only when something changes it for a while, like Empower, does the badge get a green or red rim with an arrow, and the card says why.
---

## Decision

- **A card shows the creature's own number:** the skill's strength with its own Attack, against an ordinary Defense of 100, rounded, before chance and luck. Percents stay as they are written.
- **That number looks plain.** Purity is part of the creature, so it gets no color and no note on the card. The creature's own page says it once: "Emberoth parts 5 of 5: +30% attack. With 136.5 attack, 10 on a skill becomes 14."
- **Something that is there for a while changes the number and marks the badge:** Empower, a class effect such as Flare Up, the region, or a combo that the creature itself sets off. A green rim with an arrow up, or a red rim with an arrow down. The digits keep their color, so they can always be read. The card says what it is, how much, and which skill it came from.
- **What belongs to the enemy does not change the card:** Expose, its shield, its Defense, and which class is strong against which.
- **A skill that is on no creature shows its basic number,** as it is written.
- **A burn has a number of its own** when it hurts, apart from the hit.

Full rules: `docs/design/battle.md` section 7.2.

## Why

A card that said 10 while the hit did 14 looked like a mistake. Now the card and the fight agree, and a color means that something is going on right now. The price is that the same skill can show another number on another creature, which is why the creature's page explains it.
