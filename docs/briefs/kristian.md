# Brief: Kristian, engine, world and infrastructure (`@kristiankintanar`)

> **Single Source of Truth (`D-57`)** for Kristian's folders, open questions, and tasks.

## Your folders
- `packages/contracts/` (agreed shared data shapes — you review and approve changes)
- `content/regions/` (world map & region definitions)
- `convex/` (database, login, live updates & server timers)
- `scripts/` and root workspace/CI config

## Copy-paste prompt to start your AI
> `I am Kristian. Pull latest develop, read CLAUDE.md, DECISIONS.md, docs/V1_PLAN.md, docs/MEETING_AGENDA.md, and docs/briefs/kristian.md. Walk me through my next unblocked task one question at a time.`

## Finished looks like
- GitHub repo `ESHKALABURGE/ancestra` properly configured: Public (for free branch protection) or Private with clear discipline, `main` and `develop` protected (with **deletions disabled** so `develop` is never deleted on merge), all four collaborators with proper access, labels and PR template.
- Approved $0/month stack (`D-53`) live: **React + TypeScript (Vite)** hosted on **Cloudflare Pages** (with automatic PR preview links) + **Convex (Free)** for database, login, live updates and server timers, with Vitest + content schema checker running on every PR, and `.env.example` listing names only.
- Agreed shared data shapes (`packages/contracts/`): player, activity log, task definition, class, skill, creature (five genes, EX progress, parents), region.
- Sign-in (Convex Auth) and a saved player.
- A 10 by 10 world of 15 by 15 regions (five or six open at launch, at least one locked behind total level plus a boss), where each step costs energy and can trigger an encounter.
- Soft lock working for every unlock (`D-14`).
- A small agreed handshake with Justin's battle system: the map says an encounter started and with what; the battle system says how it ended.

## Already decided
D-09, D-10 (energy, daily reset), D-14 (soft lock), D-31, D-32 (world shape), D-40 (you hold the hosting/DB/login accounts), D-43 (midnight Philippine reset), D-44 (wild battles cost nothing beyond steps), D-46 (roles), D-47 (one economy file), D-48 (plain screens using Jasper's UI kit), D-50 (repo under `ESHKALABURGE`, `main`/`develop`/`feature/*` workflow), D-53 (approved stack: React + Vite on Cloudflare Pages + Convex Free), D-54 (all 4 own domain sign-off; Kristian & Jasper are Code Merge Approvers), D-56 & D-57 (per-owner folders and Single Source of Truth docs).

## Ask them
1. **Repo visibility & locks:** Confirm flipping `ESHKALABURGE/ancestra` to **Public** (as of 2026-12-26 it still showed Private) so GitHub's free plan unlocks branch protection on `main` and `develop` (keeping deletions blocked!).
2. **Sharing env settings safely:** How will the Convex deployment URL / env settings be shared with Jasper, Justin and Jason? (Never committed to Git; names only in `.env.example`.)
3. **Launch regions:** Which five or six regions are open at launch, and where is the first locked region + boss gate?
4. **Encounter rate & step cost:** How often does a step trigger an encounter (and does it vary by region), and what step cost do you propose into Jasper's `content/economy.json`?
5. **Soft-lock edge cases (`D-14`):**
   - Exactly which actions are disabled when XP drops below each unlock?
   - What happens if a player is standing inside a region that just became soft-locked? *(Recommendation: automatically teleport them safely back to the starting entrance; keep all caught creatures.)*
   - What happens if a player removes a task *after* already spending that day's energy? *(Ignore it, or deduct from tomorrow's energy?)*
6. **Map-to-battle handshake (with Justin):** What exact fields does the map pass when an encounter starts, and what does the battle system return when it ends?
7. **Phone-first map polish (P2 — safe to iterate after M1/M2):** Support installing the web app to phone home screens, tap-to-walk with energy cost preview (not keyboard arrow keys only), and free fast-travel between already-unlocked region entrances so players don't pay a commute toll?

## First tasks
**Right Now — P0 Setup (Can Start Today):**
- [ ] **GitHub housekeeping:** Flip `ESHKALABURGE/ancestra` to Public (if approved), turn on branch protection on **both** `main` and `develop` (with *Allow deletions* unchecked!), and invite **Jason's GitHub username** with Write access (Kristian = admin, Jasper = admin, Justin = write are already set).
- [ ] **Create $0/month accounts (`D-53`):** Set up **Cloudflare Pages** connected to `ESHKALABURGE/ancestra` (PR preview links + `develop` staging preview) and **Convex Free** (invite Jasper, Justin and Jason — free tier allows up to 6 members). Update `.env.example` with variable names only.
- [ ] **Scaffold the starter app:** Initialize the Vite + React + TypeScript app in `apps/web/`, Convex backend in `convex/`, Vitest test runner, and GitHub Actions CI (`typecheck` + `vitest` + JSON schema checker on every PR).

**Next — P1 (Once Jasper & Jason post their first design notes):**
- [ ] Draft the shared data shapes (`packages/contracts/`) in one small PR and share with all four.
- [ ] Build M1 foundation: Convex Auth sign-in (Google OAuth or email magic link) + saved player record.
- [ ] Answer Questions 3–6 and save `docs/design/world.md`.

**Later — P2:**
- [ ] Build the 10x10 world of 15x15 regions + movement + encounters (M2) and Soft Lock (M4).
- [ ] Add custom GitHub labels from `CLAUDE.md` and fix the `"Ansestra"` repo description typo.

## Technical notes (for Kristian's AI)
- **Why `D-53` stack stays $0/month:** Cloudflare Pages supports GitHub organization repos natively, serves Vite static assets at `0ms` Worker CPU (avoiding Cloudflare's 10ms free SSR limit), gives unlimited bandwidth/dashboard members and 500 builds/mo with PR previews. Convex Free never pauses for inactivity, includes 1M function calls/mo, 6 team members, free 5-day isolated PR preview deployments, reactive real-time sync, Convex Auth, and 1M free scheduled functions (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and midnight PHT resets (`D-43`).
- **Mobile UX (P2):** PWA `manifest.json` + A* tap-to-walk with energy preview + free fast-travel between unlocked region entry points + terrain sub-zones / Fog-of-War discovery %.
