---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#595]
title: Wild creatures of regions 1 and 2 are mostly pure
summary: In region 1 most wild creatures are pure, and in region 2 most have at least four matching parts. Region 3 stays the mixed one.
---

## Decision

How many of a wild creature's five parts match, in 100 creatures of one class:

| | Region 1 | Region 2 | Region 3 |
|---|---|---|---|
| All five | 82 (was 59) | 53 (was 24) | 12 |
| Four | 17 | 36 | 31 |
| Three | 1 | 10 | 34 |
| Fewer | 0 | 1 (was 10) | 23 |

The setting is `mixedPartChance`: 0.04 in region 1, 0.12 in region 2, and still 0.35 in region 3.

Justin decided this alone, during Season 0. The other three have not been asked.

## Why

A new player should first learn what a class is. Mixed creatures and Wanderyn mean more once a pure one is familiar, and they give region 3 a face of its own. Pure creatures are a little stronger. In fights played by the computer a good team wins region 2 about as often as before.
