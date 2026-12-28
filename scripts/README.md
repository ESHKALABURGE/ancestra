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

## Making and checking a season's world

`npm run season` is the tool of the secret session that makes a new season's world (#518). How the session works is in [docs/process/season-session.md](../docs/process/season-session.md).

| File | What is in it |
|---|---|
| `season.ts` | The commands. What they print is always safe to show: "pass", "fail" and the names of rules |
| `season/limits.ts` | Every limit, in one place. Those marked TRIAL are settled in #507 |
| `season/rules.ts` | The name of every rule, and what it asks |
| `season/skillRules.ts`, `mapRules.ts`, `wildRules.ts` | The rules that only need reading |
| `season/measure.ts`, `fights.ts`, `fightRules.ts` | The fights the computer plays, and the rules they decide |
| `season/tune.ts` | Changes the strengths until the fights come out right |
| `season/suggest.ts` | Looks for strong combinations |
| `season/cores.ts`, `worker.ts` | Share the fights over the processor's cores, and leave three of them free |

The fights always start from the same numbers, so the same world always gets the same answer.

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

## The test server updates itself

After every merge into `develop`, `.github/workflows/update-test-server.yml` puts the new server code on the test server. The screens of the test site already update by themselves on Cloudflare. When it fails, the merge gets a red cross on GitHub, and the run says in plain words that the test server was not updated and why. To try again, open the run and choose **Re-run**: it always takes the newest `develop`.

It never touches the live server: `scripts/update-test-server.mjs` stops unless the key is for a test server **and** has the name of ours.

**Turning it on, once.** Only Kristian does this.

1. **Make the place for the key.** In this repo on GitHub open **Settings**, **Environments**, and make one called `test-server`. Under **Deployment branches and tags** choose **Selected branches and tags** and add only `develop`. That way no other branch can read the key.
2. **Make the test key.** In the Convex dashboard open the project and switch to the deployment that the test site uses. Under **Settings**, **Deploy keys**, generate one that may only do `deployment:deploy`. It starts with `dev:`. Treat it like a password: never paste it in a chat, a card or a file.
3. **Give it to GitHub.** In the `test-server` environment add it as a **secret** called `CONVEX_TEST_DEPLOY_KEY`.
4. **Say which server it is.** In the same environment add a **variable** called `TEST_SERVER_NAME` with the name of that deployment, such as `some-animal-123`. The name is not secret.
