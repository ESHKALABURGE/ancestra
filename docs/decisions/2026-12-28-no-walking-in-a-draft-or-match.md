---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#377]
title: A player cannot walk while they are in a draft or a match against another player
summary: Steps and fast travel wait until a PvP draft or match is over, for both of its players. An offer, and an accepted challenge whose draft has not begun, stop nobody. A draft whose time has run out stops nobody either, even before it is saved as forfeited.
---

## Decision

1. **A player in a draft or a match cannot take a step or fast travel.** It holds for both players, on either player's turn. The world screen says why and hides the arrows. A boss fight cannot be started from the boss's tile either.
2. **They can walk again the moment it ends,** however it ends. A draft whose pick ran out of time counts as over at that moment, even if no screen has saved the forfeit yet, so a player whose opponent left is never stuck.
3. **Nothing earlier stops a player:** not an offer, and not an accepted challenge whose draft has not begun.

It is written in `docs/design/world.md` section 5.1. It does not change `docs/design/pvp.md`.

## Why

Agreed at the merge review of 27 December (`docs/meetings/2026-12-27-merge-review-round-359.md`, section 5). A step can start a wild fight, so a player could end up in a fight and a match at the same time. A match already waits for nobody, so nothing is lost by waiting for it before walking on.
