---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#24]
title: An EX skill extends the same skill, and rarer skills wait longer
summary: The EX version of a skill is the same skill with one extension chosen for it, never a new skill, and only slightly stronger. After a skill is used it waits before it can be used again - none for a common skill that only attacks one enemy, 1 turn for other common skills, 2 for uncommon and 3 for rare, with longer waits for a few strong effects. Every creature also has a small plain attack that is always ready.
---

## Decision

**EX.** The EX version of a skill is the same skill with **one extension**, chosen for that skill when it is designed. It is never a new skill, and it is only slightly stronger.

**Waiting times.** A creature can use all five of its skills in a battle. After using one, it waits a number of its own turns before using that skill again: none for a common skill that only attacks one enemy, 1 for other common skills, 2 for uncommon and 3 for rare. Stunning an enemy or cleansing the whole team waits 5, and hiding a creature waits 2, or 3 on a rare skill.

**Plain attack.** Every creature also has a small plain attack that is always ready, so it always has something to do.

This fills in `D-25`. Full rules in `docs/design/creatures.md` section 4.

## Why

An extension made for each skill keeps EX exciting while the skill stays familiar. Waiting times stop one strong skill from being repeated every turn, so all five parts matter, and tying them to rarity means one short rule covers every skill. The trade-offs are that every EX version has to be designed and balanced one by one, and that players have a few waits to follow.
