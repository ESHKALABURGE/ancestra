---
date: 2026-12-27
owner: All four (group vote)
status: accepted
issues: [#145]
replaces: the no-AI-merges part of D-38, for the green lane only, once the rule update is merged
title: Safe build code may merge into develop by itself, once Jasper's rule update is merged
summary: Group vote #145, result Yes. The group agreed to let safe build code inside the author's own folder merge into develop without a person, as card #145 describes. It is not switched on yet: Jasper checks his agents and opens the pull request that changes the rule. Until that merges, no AI merges.
---
## Decision

The group agreed to the two lanes described on card #145:

- **Green lane:** a pull request that stays inside the author's own folder, targets `develop`, passes every automated check and the Sentinel on the exact commit, and is not merged under the author's own account may merge into `develop` without a person.
- **Red lane:** everything else always needs a person to review and merge it. That includes releases into `main`, shared data, the database and login, the rules and docs, the checks themselves, and any change in another owner's folder.

**This is not switched on yet.** Jasper checks his agents first, then opens the pull request that changes the merging rule in `CLAUDE.md` and the setting in `scripts/merge-policy.json`. Until that pull request is merged, `D-38` stands as written: no AI merges, and `autoMergeGreenLane` stays `false`.

Group vote #145 asked whether to allow this. The result, settled at the merge review of round #234 on 27 December 2026, is **Yes**.

## Why

Once the automated checks and the Sentinel are running, having a person press merge on every small, safe change inside someone's own folder adds work without adding safety. Anything shared or risky still goes through a person.
