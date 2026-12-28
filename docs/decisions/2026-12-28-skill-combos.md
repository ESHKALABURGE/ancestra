---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#449]
title: A skill may have a combo, which is stronger when something is already true
summary: A skill may say that its hit, heal or shield is stronger when its user or its target already has a named effect, such as burning. It looks at the fight and never at a creature's class, so any creature can use one.
---

## Decision

A skill may have one combo. It says four things: whose effects to look at (the creature using the skill, or its target), which effect must already be there, what gets stronger (the skill's hits, its healing or its shield), and by how much. The EX version has the same combo. The content checker refuses a combo that could never work.

This is Justin's own addition. It was not discussed at the merge meeting on 27 December. The menu of 13 effects stays as it is (`2026-12-27-menu-of-skill-effects.md`): a combo changes the strength of an effect and adds no new one.

## Why

Many skills felt alike, and nothing rewarded planning a team. A combo looks at the fight and not at the class, so a creature that mixes classes can use one as well as a pure one. The trade-off is one more thing for a player to read on a skill.
