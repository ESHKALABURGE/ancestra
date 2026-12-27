---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#47]
title: A wild creature is harder to capture the more rare parts it has
summary: A wild creature's capture level depends only on how many of its five parts are rare. None is Easy, 1 is Normal, 2 is Hard, and 3 or more is Very hard. Justin sets the chance for each level.
---

## Decision

A wild creature's capture level comes from how many of its five parts have a rare skill: **0 is Easy, 1 is Normal, 2 is Hard, and 3 or more is Very hard.** Nothing else changes the level.

The full rule is in `docs/design/creatures.md` section 5. Which skills are rare is decided in #136, and Justin sets the chance for each level (`docs/design/capture.md`).

## Why

The best skills become the hardest to get, which players can understand, and it works for every class and for Wanderyns. The trade-off is that a creature with 5 rare parts is no harder to capture than one with 3, and a creature with many matching parts but no rare ones is Easy.
