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
  - **Labels on pull requests:** `Sentinel OK` (Definition of Done YES and no must fix), `Muad'Dib OK` (Justin's AI joined it with `develop` and the other ready ones, and every test passes) and `Fix needed` (a must fix, a clash or a failed check). Justin's watcher puts them on. A new version takes both OK labels off. They only inform: the lane never looks at them. `needs-pitch` is no longer added by itself, but still holds a pull request when someone adds it.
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

## The daily copy of the live game

Every day a job copies the whole live game out of Convex: every table, the accounts, and the stored pictures. It locks the copy and keeps it in a private repo of Kristian's, for the whole season. **No copy ever goes in this repo, locked or not.** It is public, and `npm run backup` refuses to save one here.

**Turning it on, once.** Only Kristian does this, after the live site works (below).

1. **Make a private repo** on GitHub, with a README so that it is not empty. Give nobody else access.
2. **Make the backup key.** This puts it on the clipboard without showing it. Save it in your password manager at once: **without this key no copy can ever be opened.**
   ```bash
   npm run -s backup new-key | pbcopy
   ```
3. **Give it to the private repo.** There, open **Settings**, **Secrets and variables**, **Actions**, and add it as the secret `BACKUP_KEY`.
4. **Make a key that may only copy.** In the Convex dashboard, on the **Production** deployment, open **Settings**, **Deploy keys** and generate one. Allow only viewing, creating and downloading backups. Add it to the private repo as the secret `CONVEX_DEPLOY_KEY`. It is not the key Cloudflare has.
5. **Add the job.** Copy `scripts/backup-job.yml` into the private repo, as `.github/workflows/backup.yml`.
6. **Try it.** In the private repo open **Actions**, choose the job and press **Run workflow**. A file ending in `.locked` appears in the folder `copies`.
7. **Look again after three days.** Convex keeps two backups at a time on the free plan, and its guide does not say whether these copies count. If they do, the third day fails and GitHub sends an email.

**Bringing a copy back.** Try it once on a database of your own before you ever need it.

1. Download the copy from the private repo. Put the backup key on the clipboard, and open the copy:
   ```bash
   BACKUP_KEY="$(pbpaste)" npm run backup open ~/Downloads/<the copy>.locked ~/opened.zip
   ```
2. Put it in the database. **This replaces everything that is there.** As written it is your own test database. For the live one, first make a fresh copy with **Run workflow**, then add `--prod` here and in the next step.
   ```bash
   npx convex import --replace-all ~/opened.zip
   ```
3. Start the timers again. They are not in a copy, and without this a live match that was going on is stuck. Running it twice does no harm.
   ```bash
   npx convex run restore:startTimers
   ```
4. Delete the opened file and the downloaded one. The opened one holds everyone's accounts.

**What a copy does not hold:** the code, and the private settings of the server, such as `BOSS_FILE_KEY`. Keep those in your password manager too.

## What the error page shows

When something breaks, the game shows one error page (`apps/web/src/errors/CrashGuard.tsx`). `scripts/error-settings.ts` is the one place that decides which kind. Previews, `develop` and a laptop show a short reason and a **Copy details** button. The live site (`main`), and any build that does not know where it is for, show only a friendly message. There is nothing to set up: Cloudflare says by itself which branch it builds.

## The live site and its own database

`main` publishes the live site, with a live database of its own. `develop` and every other branch publish previews, which share one test database. `npm run build:site` keeps the two apart: only `main` may touch the live database, and it stops if the live key is missing.

**Turning it on, once.** Only Kristian does this. Leave step 3 until steps 1 and 2 are done, or the live site cannot be published.

1. **Make the live key.** In the Convex dashboard open the project, switch to its **Production** deployment, open **Settings**, find **Deploy keys** and generate one. It starts with `prod:`. Treat it like a password: never paste it in a chat, a card or a file.
2. **Give it to Cloudflare.** In the Pages project open **Settings**, then the variables, and add `CONVEX_DEPLOY_KEY` as a **secret** for **Production** only. Do not add it to Preview.
3. **Change the build command** in the same Cloudflare settings from `npm run build` to `npm run build:site`. **Do this only just before the release in step 4.** The setting counts for every branch, so a branch that does not have `build:site` yet stops getting a preview until `develop` is merged into it.
4. **Release.** Merge a pull request from `develop` into `main`. Cloudflare then updates the live database and publishes the site.
5. **Check it.** Set the invite code first (`convex/README.md`, "The invite code"): without it nobody can join. All four sign up on the live address, and then the code is taken away. Accounts from the previews do not exist there, because it is a different database.

Settings kept in the test database are not copied either. Anything set there with `npx convex env set` has to be set again with `--prod` at the end.
