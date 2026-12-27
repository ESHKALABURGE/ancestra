---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#22]
title: Skills are built from a menu of 13 effects
summary: Every skill is one or two effects from a menu of 13: Strike, Sweep, Flurry, Heal, Shield, Recovery, Damage over time, Stun, Provoke, Speed up or down, Invisible, Cleanse, and Empower or expose. Effects do not stack, and sudden death ends long fights. Full rules in docs/design/battle.md section 7.
---

## Decision

Every skill is built from one or two effects on a menu of 13: Strike, Sweep, Flurry, Heal, Shield, Recovery, Damage over time, Stun, Provoke, Speed up or down, Invisible, Cleanse, and Empower or expose. A skill also says who it targets, how strong it is and how long it lasts; those numbers are Jason's. The battle rules add: the same effect does not stack, durations are counted in the affected creature's own turns, a creature cannot be stunned twice in a row, a side always has one creature that can be targeted, and sudden death ends any fight that runs too long.

Full rules: `docs/design/battle.md` section 7.

## Why

A fixed menu lets Jason write dozens of skills without each one needing new battle code, and keeps the battle rules small enough to test. The effects most open to abuse on a speed meter (moving a turn bar, extra turns, revive, counter-attacks) are left out of version 1.
