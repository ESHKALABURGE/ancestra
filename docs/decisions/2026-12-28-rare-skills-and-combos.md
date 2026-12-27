---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#352, #373, #374, #450]
replaces: 2026-12-27-ex-extension-and-skill-waiting-times.md (only the 3-turn wait for rare skills) and 2026-12-27-menu-of-skill-effects.md (only the limit of two effects, for rare skills)
title: Rare skills do more and wait 4 turns, and some skills are combos
summary: A rare skill has up to four effects and waits 4 of its creature's turns, up from 3. Some skills are combos, which are stronger when something is already true, such as the enemy burning. A skill that hides the whole team leaves its user in sight.
---

## Decision

- **Rare skills wait 4 turns**, a rare skill with Invisible included. They waited 3 before. This changes one line of `2026-12-27-ex-extension-and-skill-waiting-times.md`; the rest of it stands.
- **A skill may have a combo.** Its hits, its healing or its shield are stronger when its user or its target already has a named effect. It is judged on what was true before the skill was used, for each creature it lands on. 18 skills have one: two ordinary skills and one rare skill in each class. The bonus is 50%, and 100% on Dusk Claws, which strikes from hiding.
- **A skill that hides the whole team leaves the creature using it in sight.**
- **Emberoth's damage over time is burn and Noctharn's is poison**, Venom Touch included. Briaroth's thorns have no label.

Full rules: `docs/design/battle.md` sections 7.2 and 7.3, and `docs/design/creatures.md` section 4.2.

**Where this comes from.** The group agreed on 27 December that a rare skill may have 3 or 4 effects with a longer wait (`docs/meetings/2026-12-27-merge-review-round-359.md`, section 2, question 5), and left how much longer to Justin (section 5, Justin 1). Jason was in that meeting. The combos are Justin's own addition, not from the meeting: what a combo is, is in `2026-12-28-skill-combos.md`.

## Why

Many skills felt alike, and rare ones were only slightly bigger versions of common ones. Combos reward planning a team, and rare skills are now worth looking for. The longer wait pays for the extra effects. Every number is a starting number, to be tuned after playing.
