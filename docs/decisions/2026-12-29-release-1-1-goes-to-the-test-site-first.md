---
date: 2026-12-29
owner: Justin
status: accepted
issues: [#585, #586, #587, #507]
title: Release 1.1 goes to the test site before everybody has said yes
summary: Justin decided to merge the three pull requests of release 1.1 into develop without waiting for the approvals they need, each as one bundle. This is an exception, for these three only. Nobody else has agreed to it. Nothing of it reaches the live game before the others have answered.
---

## Decision

**This is Justin's decision alone, written down so that everybody can see it.** Kristian, Jasper and Jason have not agreed to it. It is an exception for the three pull requests of release 1.1 (cards #585, #586 and #587). The rules themselves stay as they are.

1. **They merge into `develop` without waiting for approvals.** These are normally needed: Kristian for the server, the saved data, the maps and `CONTRIBUTING.md`, Jasper for the look and the movement, Jason for the skills.
2. **Each is one bundle.** Normally one pull request finishes one small card. The parts of 1.1 lean on each other, and are meant to be played together.
3. **Justin may merge them.** Normally nobody merges their own.
4. **They still have to work.** Every check passes, and the Sentinel finds nothing left to fix.

**What stays open stays a proposal,** and being on the test site does not settle it:
- Six real-life skills, the game opening on Home, and updates in batches: all four (`docs/MEETING_AGENDA.md`).
- What an owner says about their own area on the pull request or on its card.

**The live game waits.** A release into `main` needs Kristian or Jasper as always, and none of this goes there before the others have answered. A no is changed or taken out first.

## Why

The tuning round (#507) needs the four of us to play the version we will tune, and playing it is the easiest way to judge it. On the test site a mistake costs little. The price is that the others find it there before they were asked, and that something may have to be taken out again.
