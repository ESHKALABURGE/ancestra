---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#46]
title: How a class file is written, and who each effect lands on
summary: Emberoth is the pattern for every class file. A skill has one target, and a helpful effect on a skill that targets enemies lands on the creature using it, so no skill attacks an enemy and helps a different friend. Each skill also says in plain words what it and its EX version do.
---

## Decision

`content/classes/emberoth.json` is the pattern for every class file. It holds all 25 skills of the class with their EX versions.

- **One target per skill.** Harmful effects land on the target. A helpful effect on a skill that targets enemies lands on the creature using the skill.
- **What the numbers mean** is fixed for each effect: damage strength, points of Health, or percent.
- **Plain words.** Each skill can carry a description of what it does and what its EX version adds.

The full guide is in `content/classes/README.md`.

## Why

The shared shape gives a skill one target, but many skills attack and also help their user. One short rule covers all of them without a second target to choose or build. The trade-off is that a skill can never attack an enemy and help a chosen friend in one move, so three early Emberoth ideas were redesigned.
