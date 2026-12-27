---
date: 2026-12-27
owner: Jason
status: accepted
issues: [#19]
title: A creature's stats come only from its class and matching parts
summary: Every creature starts from the same plain stats and gets only its class bonus, which depends on how many parts match. Other parts add no stats and nothing is random, so creatures of the same class and purity have the same stats and differ by their parts and skills.
---

## Decision

A creature's stats come only from its class and how many of its parts match that class. Every creature starts from the same plain stats, then gets its class bonus. A Wanderyn gets none.

Parts that do not match add no stats, and nothing about a creature's stats is random. Two creatures of the same class and purity have the same stats. They differ by their five parts and the skills those parts bring.

The full rule and examples are in `docs/design/creatures.md` section 3.4.

## Why

It is easy to understand, needs no extra numbers, and matches how the balance tests were run. Skills already make creatures different. The trade-off is that a second creature of the same class and purity is never stronger or weaker in stats, so it can feel less special.
