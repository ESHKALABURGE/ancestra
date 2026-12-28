---
date: 2026-12-28
owner: Justin (proposes), all four confirm
status: proposed
issues: [#498, #507]
replaces: Nothing until all four agree (#507). Then, for the live Season 1 world only, parts of D-49 (who designs the skills), D-62 (who sets the behaviour styles), D-66 (where the boss stands), D-83 (how the art of the 30 rare skills is made), 2026-12-27-encounter-tables.md (which classes and rare skills are where, and which class region 2 favours) and 2026-12-27-rarity-levels.md (which 30 skills are rare). The practice world keeps all of them.
title: Season 1 is played in a secret world that an AI generates just before launch
summary: Everything built so far is the practice world. Just before launch an AI generates the real one inside public limits, with new skills, skill stories, rare skills and their art, map layouts, wild creatures and boss, and saves it sealed so that none of the four has seen it. The rules, the 13 skill effects, the classes, the region themes, all other art and the real-life side stay the same. This is the full form of the blind rebalance. Full rules in docs/design/season-seed.md.
---

## Decision

**This is a proposal.** Justin and Jasper chose the direction, and it changes things the whole group agreed on. All four settle it in one sitting before the generator runs (#507), together with the limits the AI works inside. Until then every earlier decision stands, and the generator does not run. Building the parts that are useful either way can start.

Everything in the game today is the **practice world**. We build, test and tune on it in the open. Just before launch, an AI generates the **Season 1 world** in one separate session, inside public limits, and saves it sealed. An automatic check reports only pass or fail.

**Generated:** all 150 skills (name, power, EX version, story, and which 30 are rare), new card art and part art for those 30 rare skills, the layout of all 27 maps, where the start tile, crossings, boss and landmarks are, which wild creatures live where and how they fight, which class region 2 favours, the boss, and a few strong combinations to discover.

**Not generated:** the rules, the 13 skill effects, the classes with their core effects and stories, the three regions with their names and themes, the tile types, every other picture, and the whole real-life side (tasks, XP, energy, prices, unlock levels).

**The only new art is for the 30 rare skills**, one card picture and one body part each, made grander than the rest. An AI makes it in the same sealed session, and nobody sees a picture before it is found in the game. Every other skill uses a picture that exists, and new maps use the tiles that exist.

**What this would change in earlier decisions.** Only once all four agree, and only for the live Season 1 world. The practice world keeps every one of them.

| Earlier decision | What it says | In the live Season 1 world |
|---|---|---|
| `D-49` | Jason designs the skills freely | The skills are generated, inside Jason's classes, body parts and rarity spread |
| `D-62` | Justin sets how smart wild creatures are and their styles | Each region stays as smart as it is. Which style a creature has is generated |
| `D-66` and `docs/design/world.md` section 1.2 | The boss stands on a fixed tile in the far map of region 2 | The boss stands on a generated tile in region 2, about as far from the start |
| `D-83` | Pictures are cleaned up by hand | For the 30 rare skills only, an AI makes and checks the pictures by Jasper's recipe |
| `2026-12-27-encounter-tables.md` | Which classes are most common where, which rare skills are where, and that region 2 favours Emberoth | Those three are generated. Group sizes, how smart they are, capture chances, EX, and the 2 and 3 split of each class's rare skills stay |
| `2026-12-27-rarity-levels.md` | Which 30 skills are rare | Generated. Two common, two uncommon and one rare for each body part of each class stays |

It builds on the blind rebalance from the merge review of round #359 and on the sealed boss (`docs/decisions/2026-12-27-secret-boss-written-by-ai-and-sealed.md`), whose rules stay as they are. Balancing the classes by hand (#362) is no longer a job of its own: its targets become limits for the generator, which all four agree on (#507). The full list and the limits are in `docs/design/season-seed.md`.

## Why

The four players are also the four designers. By launch they would know every rare skill, every map and where the boss stands, and most of the fun of discovering them would be gone. The trade-off is that no person will have played the final world before launch, so the automatic check has to be strict, and small patches fix what it misses while we play.
