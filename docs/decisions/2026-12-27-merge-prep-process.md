---
date: 2026-12-27
owner: Justin (proposed for all four, with two additions from Jasper)
status: accepted
issues: [#232]
title: Merge prep is the shared way to get pull requests ready for a merge review
summary: Anyone can say "run merge prep" at any time, once per round. The first run opens a merge round with a cutoff; each person's AI then does housekeeping, later answers the comments left for them, and once all four have done both, one AI writes the merge plan. The steps live in docs/process/merge-prep.md. No rule about approving or merging changes.
---

## Decision

There is one shared way to prepare pull requests for a merge review. It is written in `docs/process/merge-prep.md`, with a skill (`/merge-prep`) and one line in `CLAUDE.md` that point to it.

1. **One phrase.** A person says "run merge prep". The AI reads the open merge round and does whichever step is due: open a round, housekeeping, replies, or the merge plan. The person says it once per round: the AI comes back by itself for the later steps when the others have done theirs, or, if its tool cannot, says exactly when to say it again.
2. **A merge round has a cutoff.** The first run opens a "Merge round" issue listing the open pull requests. Pull requests opened later wait for the next round. During a round, a pull request in it changes only through its author's merge prep.
3. **Housekeeping** covers a person's own pull requests, their view on everyone else's, clashes, the board and their open votes. **Replies** answers what the others then left.
4. **The merge plan** is written once all four have done both, by one AI (Justin's, for now). It is one checklist in merge order, plus a deck of the round's decisions for the meeting.

The Sentinel stays the first gate. Who approves and who merges is unchanged: no AI merges.

## Why

Each AI was preparing for the merge review in its own way, so pull requests arrived at the meeting in different states and nobody could tell which were ready. One written set of steps, run by one phrase, means every AI does the same thing and a person cannot ask for the wrong step. Recording progress on the round issue lets anyone run their part whenever they are free.
