---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#308, #444]
replaces: D-63 (only the part saying a beaten boss can be fought again at the same cost, with no daily limit)
title: One boss fight a day once a player has beaten it
summary: A player who has beaten a boss gets one fight against it in each day of their own, win or lose, at the same energy cost. The day they first beat it counts as that day's fight. Until they have beaten it, they can try as often as they can pay. Full rules in docs/design/battle.md section 3.3.
---

## Decision

Once a player has beaten a boss, they get one fight against it a day. The day is their own and turns over at their reset time (`D-78`). Every fight they enter counts, whether they win, lose or run away, and the day of the first win counts as that day's fight. A player who has had the day's fight is told when the next one opens, before any energy is taken.

The group settled this at the merge meeting on 27 December (`docs/meetings/2026-12-27-merge-review-round-359.md`, section 5, Justin 8).

This replaces the part of `D-63` that says a beaten boss "can be fought again at the same cost" with no limit but energy. Everything else in `D-63` and `D-81` stands: every attempt still costs energy on entry. That includes trying as often as you can pay before the first win. The meeting left that point open for Justin (section 6, question 1), so it stays as it was.

Full rules: `docs/design/battle.md` sections 3.3 and 3.4.

## Why

A beaten boss should stay worth coming back to over a season without becoming the place to farm rare escorts all day. The trade-off is that a player with energy to spare has to wait for their next day.
