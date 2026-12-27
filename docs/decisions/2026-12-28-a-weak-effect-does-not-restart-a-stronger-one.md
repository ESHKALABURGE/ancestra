---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#361]
title: A weak effect does not restart a stronger one's timer
summary: When an effect lands on a creature that already has it, only one that is just as strong or stronger restarts the timer. A weaker one changes nothing, and the battle says so.
---

## Decision

When an effect lands on a creature that already has it, a stronger one takes its place and one just as strong restarts its timer. A weaker one changes nothing at all, and the battle tells the player that a stronger one is already there. Burn and poison are still two separate effects, so this works within each.

This changes `docs/design/battle.md` section 7.3, where any effect restarted the timer, and that section now has the full rule. Effects still do not stack, as `2026-12-27-menu-of-skill-effects.md` says.

## Why

Justin decided this on 27 December. A small poison of about 3 a turn could keep a burn of 28 a turn going well past its 2 turns. The trade-off is that a weak effect used at the wrong moment is wasted, so the battle says why.
