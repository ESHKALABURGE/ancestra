---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#201]
replaces: D-63 (only the part saying Justin writes the boss by hand)
title: An AI writes each boss inside public limits, and it is kept as a sealed file
summary: No person writes a boss. An AI writes the boss and its escorts once, inside public limits Justin sets, and saves only a sealed file in content/encounters/. The key lives in the server's private settings. An automatic check reports pass or fail. Full rules in docs/design/battle.md section 3.5.
---

## Decision

None of the four should know a boss before fighting it. An AI writes the boss and its escorts in one separate session before launch, inside public limits that Justin writes (total strength, number of escorts, allowed styles, sharpness and effects). Anything unusual it does is built from the menu of skill effects. The session saves only a sealed file in `content/encounters/`; the key is kept in the server's private settings and the server unseals it when a fight starts. An automatic check confirms the sealed boss fits the limits and reports only pass or fail. The escorts, and the rare genes they carry, are sealed with it.

This replaces the part of `D-63` that says Justin writes the boss's exact creatures by hand. Everything else in `D-63` stands. Full rules: `docs/design/battle.md` section 3.5.

## Why

A boss that one of the four wrote is not a surprise to that person, and anything plain in the repo can be read by all four. A sealed file keeps the boss in the content files, where it is backed up and checked like every other encounter, while making it impossible to read by accident.
