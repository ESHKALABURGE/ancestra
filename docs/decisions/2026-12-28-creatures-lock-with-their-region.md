---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#379, #161]
replaces: 2026-12-27-region-penalty-is-a-1-day-closure.md (only the part that left this open)
title: What a player gained through a false task is locked until they earn the level again
summary: A creature found only in a region the player no longer has the level for stays in their collection, but cannot fight or breed until they reach that level again. Nothing is ever deleted, and children it already had are kept. The rules for the awkward cases are proposals that Kristian still has to confirm.
---
## Decision

When removing a task takes a region's level away from a player, a creature found only in that region is **locked until they earn that level again**.

- It stays in their collection, but it cannot fight or breed.
- When they reach the level again, it works again by itself.
- **Nothing is ever deleted**, and children it already had are kept.
- A player always keeps at least one creature that can fight.

**Not decided yet.** Kristian has not chosen the rules for the awkward cases. A proposal for each is in [`docs/design/world.md`](../design/world.md) section 3.6, for Kristian to confirm:

- which creatures count as found only in a region;
- a locked creature in the team, and a team with none that can fight;
- how a player always keeps one that can fight;
- a child of a locked creature, and an egg already in a nest;
- a fight, a draft or a match already going.

The rules for releasing, drafts and matches are Justin's area, so Justin has to agree to those too.

## Why

Deleting the creature would be simple, but it could already have children the player may keep, and a mistake could not be put right. Locking it takes away the gain and gives it back once it is earned. It is the same idea as every other unlock (`D-14`, `D-68`).

The trade-off is that a player can breed the creature before removing the task and keep using the child.
