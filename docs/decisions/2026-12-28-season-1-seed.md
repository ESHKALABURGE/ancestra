---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#498]
replaces: D-49 (only for the live Season 1 world, where the skills are generated within Jason's classes, body parts and rarity spread; the practice world keeps Jason's skills)
title: Season 1 is played in a secret world that an AI generates just before launch
summary: Everything built so far is the practice world. Just before launch an AI generates the real one inside public limits, with new skills, skill stories, rare skills and their art, map layouts, wild creatures and boss, and saves it sealed so that none of the four has seen it. The rules, the 13 skill effects, the classes, the region themes, all other art and the real-life side stay the same. This is the full form of the blind rebalance. Full rules in docs/design/season-seed.md.
---

## Decision

Everything in the game today is the **practice world**. We build, test and tune on it in the open. Just before launch, an AI generates the **Season 1 world** in one separate session, inside public limits, and saves it sealed. An automatic check reports only pass or fail.

**Generated:** all 150 skills (name, power, EX version, story, and which 30 are rare), new card art and part art for those 30 rare skills, the layout of all 27 maps, where the start tile, crossings, boss and landmarks are, which wild creatures live where and how they fight, which class a region favours, the boss, and a few strong combinations to discover.

**Not generated:** the rules, the 13 skill effects, the classes with their core effects and stories, the three regions with their names and themes, the tile types, every other picture, and the whole real-life side (tasks, XP, energy, prices, unlock levels).

**The only new art is for the 30 rare skills**, one card picture and one body part each, made grander than the rest. An AI makes it in the same sealed session, and nobody sees a picture before it is found in the game. Every other skill uses a picture that exists, and new maps use the tiles that exist.

**What this changes in earlier decisions,** and only for the live Season 1 world. `D-49` says Jason designs the skills freely. There, the skills are generated instead, inside Jason's classes, body parts and rarity spread. Jason's 150 skills stay as they are in the practice world. The boss also stands on a generated tile instead of the fixed one in `docs/design/world.md` section 1.2.

It builds on the blind rebalance from the merge review of round #359 and on the sealed boss (`docs/decisions/2026-12-27-secret-boss-written-by-ai-and-sealed.md`), whose rules stay as they are. Balancing the classes by hand (#362) is no longer a job of its own: its targets become limits for the generator. The full list and the limits are in `docs/design/season-seed.md`.

## Why

The four players are also the four designers. By launch they would know every rare skill, every map and where the boss stands, and most of the fun of discovering them would be gone. The trade-off is that no person will have played the final world before launch, so the practice world has to be played properly first, and the automatic check has to be strict.
