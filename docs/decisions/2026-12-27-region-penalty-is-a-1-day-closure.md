---
date: 2026-12-27
owner: Kristian
status: accepted
issues: [#161]
replaces: 2026-12-27-penalty-when-removing-a-task-locks-your-region.md (only the part that left the penalty undecided)
title: Losing the region you are in closes it to you for 1 day
summary: When removing a task locks the region a player is standing in, that region stays closed to them for 1 day, even if they earn the level back sooner. The player is told before confirming. What happens to things gained there through a false task is still open.
---
## Decision

When removing a task locks the region a player is standing in, that region stays closed to them for **1 day**, on top of what `D-68` already does. Earning the level back sooner does not open it early.

The full rules are in [`docs/design/world.md`](../design/world.md) section 3.4.

**Still open:** what happens to something a player gained in a region they only reached through a false task. It is question 8 in [`docs/briefs/kristian.md`](../briefs/kristian.md), and this decision does not answer it.

## Why

The group voted for a penalty in this one case (#161) and gave the choice to Kristian. Closing the region fits the reason: the player loses the place they had not earned, and everything else still works.

Kristian first proposed 3 days. The [merge review of round #359](../meetings/2026-12-27-merge-review-round-359.md) asked for something lighter and agreed to start with 1 day. It is a setting, so it can change after playing.

The trade-off is that it adds nothing for a player who needs more than a day to earn the level back.

Two others were considered and not chosen: moving the player to the start map, which barely hurts, and an energy fine, which would add to energy the player may already owe.
