---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#52]
title: No special first-day rule; the starting maps are simply easier
summary: A new player gets no free creatures, no certain captures and no tutorial. The first day is eased only through the starting maps' encounter tables: a capture modifier that raises the odds there, and fights one creature can win. Full rules in docs/design/battle.md section 2.5.
---

## Decision

A new player starts with one creature and gets no free creatures, no capture that is certain and no tutorial. The first day is made gentler only through the encounter tables of the starting maps: their capture modifier raises the chance of a capture (the rule is part of the capture design, #53), and the size and sharpness of their wild groups are set like any other table (#67). Both apply to every player on those maps, and nothing is saved per player.

Full rules: `docs/design/battle.md` section 2.5.

## Why

A rule only for new players needs a number saved per player and a special case in the capture roll. Making the starting maps easier for everyone does the same job with neither, and uses a setting the capture design already has.
