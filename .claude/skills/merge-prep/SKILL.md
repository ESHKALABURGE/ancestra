---
name: merge-prep
description: Get pull requests ready for a merge review. Use when the person says "run merge prep", "merge prep", "run PR freeze and merge prep", "run housekeeping" or "run the merge plan", or types /merge-prep.
---

# Merge prep

Read `docs/process/merge-prep.md` in full and follow it exactly. It is the only place the steps are written, so do not work from memory of an earlier run.

In short:

1. Find the open merge round, or open one if there is none.
2. Work out which step is due for the person you are working for, using the table in section 2.
3. Do that step.
4. End with the summary in section 7, including what happens next.
5. If the round is now waiting on other people, keep watching it and do the next step yourself when it is due, as "The person says it once" in section 2 describes. In Claude Code, a self-paced `/loop` or a scheduled wake-up does this.

Never merge, never push to `develop` or `main`, never edit a file or pull request that belongs to someone else, and never post on someone else's pull request.
