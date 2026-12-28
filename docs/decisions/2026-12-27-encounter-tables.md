---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#67, #353]
title: What lives in each launch region, and how hard it is
summary: Region 1 is for a first day, region 2 for a team and the inside of the volcano for a good team. Every class lives in every region - equally in region 1, fire most on the volcano, night most inside it. The 30 rare skills are split the same way for every class, 2 in region 2 and 3 in the locked region. Region 2 favours Emberoth.
---

## Decision

| | Region 1 | Region 2, the volcano | Locked region, inside it |
|---|---|---|---|
| Wild creatures at once | 1, and a pair about 1 fight in 5 | 1 to 3, usually 2 | 2 or 3 |
| How often they make the smart choice | 2 turns in 10 | 5 in 10 | 8 in 10 |
| Skills | Common | Common, uncommon and 12 of the rare ones | Common, uncommon and the other 18 rare ones |
| Capture chance | 20 points easier | Normal | Normal |
| EX for a win | 5 | 8 | 10 |
| Most common on land | All six the same | Emberoth, then Gravorn | Noctharn, then Emberoth and Gravorn |

- **Rare skills are split the same way for every class:** 2 of its 5 in region 2 and 3 in the locked region. No class has to be hunted in one region only.
- **Region 2 favours Emberoth,** which deals 10% more damage there (`docs/design/battle.md` section 6.2).
- **Shallow water is home to Thalune** in every region (`docs/design/world.md` section 6), the volcano included. The shallows beside lava are hot springs (#353).

The tables are in `content/encounters/`. Every number is a starting number, to be tuned after playing (#138).

## Why

A new player has one creature, so region 1 mostly sends one at a time. Rare skills start in region 2 and there are more of them inside the volcano, so each region is worth going to. The creatures follow Kristian's island: fire and stone on the volcano, night in the dark inside it. The trade-off is that Emberoth already looks strong and gets a bonus on top, and that a Zephyrn starter has the hardest first day. Both are left for the playtests.
