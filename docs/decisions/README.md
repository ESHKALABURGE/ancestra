# Decisions Folder (`docs/decisions/`)

**Zero merge conflicts, forever.** Instead of four people editing the bottom line of `DECISIONS.md` at the same time (and clashing over `D-XX` numbers), every new settled decision gets **its own tiny file** in this folder.

## How to record a new decision (3 steps)
1. **Copy [`TEMPLATE.md`](TEMPLATE.md)** into a brand-new file named:
   `docs/decisions/YYYY-MM-DD-<short-topic>.md`
   *(Example: `docs/decisions/2026-12-28-running-skill-tasks.md` — lowercase letters, numbers, and hyphens only.)*
2. **Fill in the short top block** (`date`, `owner`, `status`, `title`, `summary`, optional `issues` and `replaces`) plus **two short sections** (`## Decision` and `## Why`).
3. **Do NOT edit `DECISIONS.md` in your pull request!**
   - Open your pull request normally (it will automatically enter Team Pitch review and get the purple `needs-pitch` label).
   - The second your pull request merges into `develop`, GitHub Actions automatically refreshes the index at the bottom of [`DECISIONS.md`](../../DECISIONS.md) so all four AIs see your decision right away!

## Rules
- **Historical rows `D-01` to `D-83` stay frozen** at the top of `DECISIONS.md` — never edit or delete them.
- **Never delete an old file in `docs/decisions/`.** If we later change our minds, add a new dated file and put the old filename in its `replaces:` line (and optionally change the old file's `status:` to `superseded`).
- **Local check:** Run `npm run decisions:check` (or `npm run decisions:build` to preview the regenerated `DECISIONS.md` index locally, then revert `DECISIONS.md` before pushing your PR so your PR never clashes with anyone else's!).
- **Note for GitHub Rulesets (`#10`):** When Kristian later enables strict branch rulesets on `develop`, allow `github-actions[bot]` (or the workflow) to commit `DECISIONS.md` index updates on push, or run `npm run decisions:build` periodically if direct bot pushes are disabled.
