---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#161]
replaces: 2026-12-27-penalty-when-removing-a-task-locks-your-region.md (only the part that left the penalty undecided)
title: Losing the region you are in closes it to you for 3 days
summary: When removing a task locks the region a player is standing in, that region stays closed to them for 3 days, even if they earn the level back sooner. The player is told before confirming.
---
## Decision

When removing a task locks the region a player is standing in, that region stays closed to them for **3 days**, on top of what `D-68` already does. Earning the level back sooner does not open it early.

The full rules are in [`docs/design/world.md`](../design/world.md) section 3.4.

## Why

The group voted for a penalty in this one case (#161) and gave the choice to Kristian. Closing the region fits the reason: the player loses the place they had not earned, and everything else still works.

The trade-off is that it adds nothing for a player who needs more than 3 days to earn the level back.

Two others were considered and not chosen: moving the player to the start map, which barely hurts, and an energy fine, which would add to energy the player may already owe.
