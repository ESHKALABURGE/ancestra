---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#28]
title: How stats and a skill become damage
summary: A hit does the skill's strength times Attack divided by Defense. Bonuses are added up and applied once, the result moves by up to 10% at random, and a lucky hit does one and a half times as much. Each class starts from its own Health and Attack - tough classes hit softer.
---

## Decision

A hit does **strength × Attack ÷ Defense**. All "more damage" and "less damage" percentages are added up and applied once. The result then moves by up to 10% up or down at random, a lucky hit multiplies it by one and a half, and it is rounded to a whole number, never below 1. A Shield soaks it up first.

**Each class starts from its own Health and Attack.** Tough classes have more Health and less Attack, and hard hitters the reverse. Defense (100), Speed (100) and Luck (10) start the same for everyone. The class bonus goes on top.

Burn and poison are worked out once, when they land, with no random part.

The full numbers, steps and worked example are in `docs/design/creatures.md` section 6.

## Why

Dividing by Defense means a tough creature takes less from every hit, but no hit ever does nothing. The small random range keeps fights from feeling like a sum, without deciding who wins. Different Health alone made Gravorn too strong and Noctharn too weak in tests, so Attack balances it. The trade-off is one more piece of luck in player fights, on top of lucky hits, and damage a player can only estimate rather than know exactly.
