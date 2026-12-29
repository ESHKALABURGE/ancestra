---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#595]
replaces: 2026-12-28-battles-run-on-mana.md (only the cost of skills that do nothing but attack)
title: A skill that only attacks costs 1 more mana
summary: The 33 skills that do nothing but damage cost 1 mana more. A taunt, a shield, a cleanse or a stun is then worth the place of an attack.
---

## Decision

Every skill that costs mana and has no other effect than Strike, Sweep, Flurry or Damage over time costs 1 more. These are 33 of the 150 skills. Strengths and EX versions stay as they are, and so does the plain attack.

How to set the cost of a skill is in `content/classes/README.md`.

Justin decided this alone, during Season 0. The other three have not been asked.

## Why

A team should win because of what it brings, and not only because it hits. In test fights against the practice boss, the same three creatures were played equally well, once with attacks only and once with two attacks swapped for an answer to the boss:

| | Only attacks | With an answer |
|---|---|---|
| Before | 55 of 100 | 57 |
| Attacks cost 1 more | 45 | 53 |

The trade-off is that the first fights are a little harder, and that Emberoth and Noctharn have the most skills that got dearer (10 and 8). Whether all six classes are still equally strong is checked before the seed of Season 1.
