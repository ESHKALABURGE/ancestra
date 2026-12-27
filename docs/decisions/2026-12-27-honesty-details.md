---
date: 2026-12-27
owner: Jason (proposed), all four confirm
status: accepted
issues: [#119]
title: The honesty details - when a task can be objected to, how disputes are counted, and what removing takes back
summary: Any ticked task can be objected to until the end of the next day. The disputed percentage counts tasks ticked in the last 30 days. A player can remove their own task at any time, which takes back its XP and energy; energy already spent is owed.
---

## Decision

- **Objecting:** any ticked task can be objected to until the end of the next day, by the reset time of the player who ticked it. An objection that is already open stays open after that.
- **Disputed percentage:** the share of tasks ticked in the last 30 days that have an open objection, or were removed while one was open. A withdrawn objection does not count.
- **Removing:** a player can remove their own task at any time. All its XP and energy are taken back, and energy already spent is owed (`D-68`).

The full rules and examples are in `docs/design/honesty.md`. They fill in `D-11` to `D-13` and change none of them.

## Why

A short limit means objections are raised while everyone remembers, and tasks become final quickly. Counting 30 days lets an old mistake fade. Removing only ever costs the player who does it, so there is no reason to stop someone being honest late. The trade-off is that a player who skips a day can miss the chance to object.
