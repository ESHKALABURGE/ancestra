---
date: 2026-12-27
owner: Jasper
status: accepted
issues: [#13]
title: Running pattern skill (Option A: one effort-sized run/day, lean 23 energy/skill, progressive XP-only weekly tiers)
summary: Running sets the template for all five launch skills: pick one daily run sized by effort (in minutes, combined-day splits allowed) plus one 10-minute stretch for up to 95 XP and 23 energy/day (scales cleanly 5x to 115 if PR #255's 5x scale merges), with progressive higher-level weekly bonus milestones paying XP only (0 extra energy). Full rules in docs/design/economy.md.
---

## Decision

Running (`#13`) establishes the reusable structure that Tennis, Golf, Survival and Cooking will follow:

1. **Two distinct activities (`D-04`):** (a) **Running Sessions** (pick **one** daily effort tier — Easy 20+ min, Steady 35+ min, or Intervals/Tempo 30+ min; split sessions like morning + evening combine into one single daily tier) and (b) **Mobility & Stretch** (10+ min stretch/cooldown, once daily). Measured in **minutes** so no GPS watch or running app is required (km equivalents listed as reference only).
2. **Lean per-skill daily Energy (`23` Energy max in Running against today's `100`-Energy `D-59` guidepost; scales 5× to `115` if `#37` / PR `#255` adopts the 5× whole-number scale):** Keeps a 60% 3-skill day slightly hungry (`~41` Energy at 1×), rewards an 80% day cleanly (`~55`), and reaches `~98–115` when logging all 5 skills (overall daily earning stays uncapped per `D-59`).
3. **Progressive higher-level Weekly Milestones (XP only, `0` Energy — `D-52`):** Reaching Running Lv 10, Lv 25 and Lv 50 unlocks optional higher-volume weekly XP goals (150+ / 225+ / 300+ running minutes in the week — never forced, zero split-day shortcut, and `0` extra Energy so daily Energy balance stays tight at every level).

Full task tables and anti-padding check: `docs/design/economy.md`.

## Why

Allowing only one effort-sized run tick per day prevents double-counting a single workout across multiple boxes and discourages overtraining. Pairing lean per-skill Energy with optional XP-only weekly volume tiers lets fitter, higher-level runners keep moving their XP bar safely without printing extra Energy or breaking the economy.
