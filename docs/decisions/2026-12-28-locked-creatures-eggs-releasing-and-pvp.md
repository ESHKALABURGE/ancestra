---
date: 2026-12-28
owner: Kristian and Justin
status: accepted
issues: [#379]
replaces: 2026-12-28-creatures-lock-with-their-region.md (only the part that left releasing, drafts and matches open)
title: How a locked creature affects eggs, releasing, drafts and matches
summary: An egg whose child would be locked stops its timer until the level is back. A player always keeps one creature that can never lock. A locked creature cannot be drafted, but picks already made and matches already going are played to the end.
---

## Decision

This completes `2026-12-28-creatures-lock-with-their-region.md`, which left these four cases for Justin.

- **Eggs:** an egg whose child would be locked stops its timer, and continues from where it stopped when the level is back.
- **Releasing:** a player cannot release their last creature that can never lock, such as the starter.
- **A draft already going:** picks already made stand. A locked creature cannot be picked after that. A player left with too few to pick forfeits, as in any draft.
- **A match already going** is played to its end with the same teams.

The full rules are in `docs/design/world.md` section 3.6.

## Why

Losing a region should stop a player from using what came from it, without deleting anything or changing a contest another player has already agreed to. Keeping one creature that can never lock means nobody can end up with no creature to fight with.
