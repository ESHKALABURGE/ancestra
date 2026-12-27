---
date: 2026-12-27
owner: Justin
status: accepted
issues: [#318]
replaces: the housekeeping and replies steps, and the "view on every pull request" step, in 2026-12-27-merge-prep-process.md
title: Merge prep is one pass, works by stack, and opens the merge plan with the big picture
summary: Merge prep becomes one pass. A person is asked for a view only on pull requests the merging rule needs them for, stack by stack, and their AI posts their "ok" or "ask" once they have said it. The merge plan opens with what the round gives the game, chunk by chunk, and the meeting walks every chunk. Who approves, what counts as the safe lane, and that no AI merges do not change, so this did not go to a group vote.
---

## Decision

Merge prep (`docs/process/merge-prep.md`) changes in these ways. Everything else in it stays as it was.

1. **One pass.** "Housekeeping" and "replies" become one step, prep, marked `Prep done: <name>` on the round. Running merge prep again later answers any new comments.
2. **A view only where the rules need one.** A person is asked about the pull requests the Merging rule in `CLAUDE.md` needs them for, and no others. Anyone may still comment on anything.
3. **The AI posts its own person's "ok" or "ask",** once that person has said it in their own words. It never gives a view for them.
4. **By stack.** Pull requests that sit on one another are listed, asked about and merged as one group, bottom first. A stack may be merged by merging its top pull request.
5. **An "ok" survives a branch being brought up to date.** It needs a fresh look only when the pull request's own changes change.
6. **Lanes are checked again after each merge.** The safe lane is still the one voted in #145. A safe card on an unsafe one reads unsafe only until the one beneath merges. A safe-lane pull request needs no comments from anyone else: while the safe lane is switched on the Sentinel merges it by itself, and while it is off Kristian or Jasper merges it on the checks and the Sentinel alone.
7. **One list of questions per person** on the round issue, in place of questions scattered over pull requests.
8. **The merge plan opens with the big picture:** chunks of the game, and for each what is now true, what is still missing and whose it is, and which pull requests make it up.
9. **The meeting walks every chunk,** with a short FYI for each, then its open questions. Nothing is skipped because nobody disagreed.
10. **What has not been run live is listed** in the plan.
11. **A pull request the Sentinel has not passed is listed apart** and joins the round when it passes.
12. **Names in plain words,** with the number after.

Who approves and who merges is unchanged: every pull request still needs Kristian or Jasper, shared data still needs Kristian, an owner's area still needs that owner, nobody merges their own, and no AI merges.

## Why

The first rounds were small. The next one holds about sixty pull requests, many of them stacked, and the first way of working asked all four people for a view on every one of them, one at a time, in two passes. That is slow without being safer: the checks and the Sentinel already look at every pull request, and the merging rule already says whose approval counts. Asking only the people the rules need, by stack, keeps the same safety with far fewer steps. Opening with the big picture lets the group see what a round moves forward in the game, not only a checklist.
