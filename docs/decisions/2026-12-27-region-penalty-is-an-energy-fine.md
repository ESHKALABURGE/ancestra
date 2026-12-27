---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#161]
replaces: 2026-12-27-penalty-when-removing-a-task-locks-your-region.md (only the part that left the penalty undecided)
title: The penalty for losing the region you are in is an energy fine
summary: When removing a task locks the region a player is standing in, they owe a fixed amount of extra energy, taken from what they earn next. Jasper sets the amount in the economy file. The player is told before confirming.
---
## Decision

When removing a task locks the region a player is standing in, they owe a **fixed amount of extra energy**, on top of what `D-68` already does. It comes off the energy they earn next.

**Jasper sets the amount.** Until then there is no number, and nobody is fined.

The full rules are in [`docs/design/world.md`](../design/world.md) section 3.4.

## Why

The group voted for a penalty in this one case (#161) and gave the choice to Kristian. An energy fine is always felt, and it uses the owed energy the game already needs.

The trade-off is that it adds to energy the player may already owe, so they could have little to spend for a while. A fine that is too large could also make people leave a false tick up instead of removing it.

Two softer penalties were considered and not chosen: moving the player to the start map, and keeping the region closed for three days.
