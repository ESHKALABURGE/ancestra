---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#519]
title: The last small battle, breeding and tournament rules
summary: The thirteen values that were still marked as trial values are settled. Twelve stay as they were built. Wild creatures now also count burn and poison when they pick their strongest attack.
---

## Decision

**Players against each other** (`docs/design/pvp.md`)

- If both players forfeit at the same moment, nobody wins. Each has a loss and keeps their own wager.
- A player who cannot bring a full team forfeits, in every kind of match.
- The player who opened a tournament cannot leave it, only cancel it.
- A group match that nobody wins gives no points. A match of the final that nobody wins is played again.

**Wild creatures** (`docs/design/battle.md` section 2.3)

- Burn and poison count when a wild creature picks its strongest attack. Before, only hits did.
- A Guardian helps with Heal, then Shield, then Recovery. A Disruptor uses Stun, then Speed down.

**Creatures** (`docs/design/creatures.md`)

These four are in Jason's area and are how the game works today. Justin made the call on 28 December, because Jason is not available. Jason can still ask for a change.

- The plain attack is called "Plain attack" and has a strength of 15, half of an ordinary skill.
- Venom Touch's poison has a strength of 12 over its 4 turns together.
- A Thalune's healing is rounded to the nearest whole number, so a very small hit heals nothing.
- Nobody knows any skill from the start, beyond those of their own first creature.

**Breeding** (`docs/design/breeding-ex.md` section 3.2)

- The mutation chance reads Low under 5%, Medium from 5% to under 9%, and High from 9%.

## Why

Each of these already worked this way in the game and played fine in the tests, so settling them costs nothing and lets the season be built on fixed rules. The numbers can still be tuned after the playtest (#138).
