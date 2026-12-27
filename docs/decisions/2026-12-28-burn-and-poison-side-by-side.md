---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#281, #374]
title: Burn and poison can be on a creature at the same time
summary: A creature can carry one burn and one poison at most, each with its own timer. A second burn meets only the burn, and a second poison only the poison. Damage over time with no label counts as the same effect as either, so there are never more than two.
---

## Decision

Burn and poison are two different effects, so they sit side by side: one of each at most on a creature. The no-stacking rule works within each. Damage over time whose skill does not say which it is counts as the same effect as either one, and on a creature that has both it meets the stronger.

This adds to `2026-12-27-menu-of-skill-effects.md` and replaces nothing in it. Full rules: `docs/design/battle.md` section 7.3.

## Why

The group settled burn and poison side by side in the merge review of 27 December (`docs/meetings/2026-12-27-merge-review-round-359.md`). The rule for damage with no label was chosen while building it: skills without a label play exactly as they did, and a missing label can never put a third one on a creature.
