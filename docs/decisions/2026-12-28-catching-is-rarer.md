---
date: 2026-12-28
owner: Justin
status: accepted
issues: [#302, #443]
title: Catching is rarer, about 1 in 3 for an ordinary creature
summary: A free try catches an ordinary creature about 1 time in 3, one with a rare part 1 in 4, one with two rare parts 1 in 6, and one with three or more 1 in 10. The starting maps stay kinder. The numbers are settings, to be tuned after playing.
---

## Decision

The base chances in `docs/design/capture.md` section 2 become **35%, 25%, 17% and 10%** for the four capture levels, from easy to very hard. They were 60%, 40%, 25% and 10%.

The starting maps keep their modifier of plus 20, so an ordinary creature there is caught a little over half the time.

## Why

The group asked on 27 December for a catch about 1 time in 3, down to 1 in 5 or 6, while the first days still feel good (`docs/meetings/2026-12-27-merge-review-round-359.md`, section 2, question 3). The trade-off is that collecting takes longer. The very hard level was already below that range, so it stays where it was.
