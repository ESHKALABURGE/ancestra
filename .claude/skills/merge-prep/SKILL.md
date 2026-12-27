---
name: merge-prep
description: Get pull requests ready for a merge review. Use when the person says "run merge prep", "merge prep", "run PR freeze and merge prep", "run housekeeping" or "run the merge plan", or types /merge-prep.
---

# Merge prep

Read `docs/process/merge-prep.md` in full and follow it exactly. It is the only place the steps are written, so do not work from memory of an earlier run.

In short:

1. Find the open merge round, or open one if there is none.
2. Work out which step is due for the person you are working for, using the table in section 2.
3. Do that step. Prep is one pass: there is no separate replies step. Go stack by stack, and ask the person for a view only on pull requests the Merging rule needs them for.
4. End with the summary in section 7, including what happens next.
5. If the round is now waiting on other people, keep watching it and do the next step yourself when it is due, as "The person says it once" in section 2 describes. In Claude Code, a self-paced `/loop` or a scheduled wake-up does this.

Tell the person about a pull request or a card by its name in plain words, with the number after.

Never merge, never push to `develop` or `main`, and never edit a file or pull request that belongs to someone else. Post on someone else's pull request only to pass on your own person's "ok" or "ask", after they have said it in their own words.
