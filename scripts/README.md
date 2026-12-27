# Automated Checks & Tools (`scripts/`)

**Owner:** Kristian (`@kristiankintanar`) for repo CI scripts; Jasper (`@AcidTCell`) for art-asset validator & economy/balance simulator scripts.

## Active PR "Metal Detector", Team Pitch Gate & Risk-Tier Engine (v3)
Run automatically by `.github/workflows/pr-checks.yml` (SHA-pinned Actions, 15m timeout) on every pull request into `develop` or `main`:

- **`scripts/pr-metal-detector.mjs`** — Deterministic pass/fail safety checks:
  1. Branch flow (`develop` -> `main` only)
  2. Secret, key, `.env`/`.dev.vars`/`.envrc`/`.npmrc`, PR commit-range history, and optional `FORBIDDEN_IDENTITIES` email/content scan (zero hardcoded personal identities in repo)
  3. Repo hygiene via `git ls-files -s` (zero symlinks `120000`, zero submodules `160000`, zero Trojan Source bidi characters, 5 MB file cap)
  4. JSON validation (comment-tolerant JSONC for `tsconfig*.json` / `.vscode/*.json`; strict JSON for `content/**/*.json`)
  5. `DECISIONS.md` append-only integrity (blocks edits, deletions, and duplicate `D-XX` ID spoofing; fails closed if base ref unreadable)
  6. Single Source of Truth (`D-57`/`D-58`) drift check on changed Markdown files + internal link verification
  7. Auto-runs `typecheck`, `test`, `validate:content`, and `validate:assets` once `package.json` lands
- **`scripts/pr-risk-tier.mjs`** — Single canonical fail-closed classifier shared by GitHub Actions and the 24/7 PR Sentinel:
  - **Team Pitch, Pure-Code-Only & Definition-of-Done Gate (`v3`):** ANY PR editing `DECISIONS.md`, `docs/design/`, `docs/V1_PLAN.md`, `docs/MEETING_AGENDA.md`, `docs/briefs/`, `content/`, or `apps/web/public/assets/` — OR linked to any non-code / human-judgment GitHub issue (`type: decide`, `type: agree`, `type: group vote`, `type: playtest`, `type: create`, `stuck`, `needs-pitch`) — OR missing a verified pure-code `type: build` issue (`Part of #N`) with an explicit **`Done when`** acceptance criterion — is **ALWAYS 🔴 RED LANE (NEVER auto-merged)**. Only pure code (`type: build`) inside an owner's own code drawer with clear `Done when` criteria (verified semantically by Espree before auto-merge) can enter 🟢 Green Lane.
  - Uses `git diff --no-renames -z` + raw git mode inspection (catches 101+ files, renames out of Red Lane, symlinks/submodules)
  - Keys `ownerDrawers` by immutable numeric GitHub User ID
  - Blocks nested fuse boxes anywhere (`package.json`, lockfiles, `*.config.*`, `tsconfig*.json`, `.gitattributes`, `wrangler.*`, `_headers`, `_redirects`, `functions/**`)
- **`scripts/merge-policy.json`** — Single trusted policy loaded from `origin/develop` (`autoMergeGreenLane` is `true` per unanimous Group Vote #145 (`docs/decisions/2026-12-27-safe-build-code-may-merge-by-itself.md`); includes `stop-automerge` emergency kill-switch label, `requireDoneWhenForGreenLane: true`, and daily merge cap).
- **`scripts/test-metal-detector.mjs`** — 27-case adversarial regression test suite run on every PR.

### Run Locally
```bash
node scripts/test-metal-detector.mjs
node scripts/pr-metal-detector.mjs --base-ref origin/develop
node scripts/pr-risk-tier.mjs --base-ref origin/develop --policy-ref origin/develop --allow-bootstrap --base-branch develop --head-branch feature/example --author-id 150170894
```
