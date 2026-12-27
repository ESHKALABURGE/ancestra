# Brief: Kristian, engine, world and infrastructure (`@kristiankintanar`)

> **Single Source of Truth (`D-57`)** for Kristian's folders and open questions. Kristian's tasks live on the board (`D-58`).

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
- A universe of 9 by 9 maps in nine themed regions of 3 by 3 maps, each map 15 by 15 tiles (`D-77`), with two regions open at launch and one locked behind total level plus a boss (`D-66`), where each step costs energy and can trigger an encounter, except on a safe path (#367).
- Soft lock working for every unlock (`D-14`).
- A small agreed handshake with Justin's battle system: the map says an encounter started and with what; the battle system says how it ended.

## Already decided
D-09, D-10 (energy, daily reset), D-14 (soft lock), D-32, D-77 (world shape), D-40 (you hold the hosting/DB/login accounts), D-78 (each player's own daily reset), D-44 (wild battles cost nothing beyond steps), D-46 (roles), D-47 (one economy file), D-48 (plain screens using Jasper's UI kit), D-50 (repo under `ESHKALABURGE`, `main`/`develop`/`feature/*` workflow), D-53 (approved stack: React + Vite on Cloudflare Pages + Convex Free), D-54 (all 4 own domain sign-off; Kristian & Jasper are Code Merge Approvers), D-56 & D-57 (per-owner folders and Single Source of Truth docs).

## Ask them
1. **Repo visibility & locks:** ~~Confirm flipping `ESHKALABURGE/ancestra` to **Public** (as of 2026-12-26 it still showed Private) so GitHub's free plan unlocks branch protection on `main` and `develop` (keeping deletions blocked!).~~ **Settled (`D-70`):** public once all four agree; private until then.
2. **Sharing env settings safely:** ~~How will the Convex deployment URL / env settings be shared with Jasper, Justin and Jason? (Never committed to Git; names only in `.env.example`.)~~ **Settled (`D-71`):** by private message from Kristian, kept only in `.env.local`.
3. **Launch regions:** ~~Which five or six regions are open at launch, and where is the first locked region + boss gate?~~ **Layout and gate settled (`D-66`)**: two open regions and one locked, see [docs/design/world.md](../design/world.md) section 1. **Themes settled (#286)**: one island, see section 1.5. **Names and background settled (#378)**: Wakeshore, Cinderback and Underglow, also in section 1.5. Still open: how much of the background players see, and where (with Jasper), and the gate's total level (#36, after Jasper's economy simulation).
4. **Encounter rate & step cost:** ~~How often does a step trigger an encounter (and does it vary by region), and what step cost do you propose into Jasper's `content/economy.json`?~~ **Settled (#35, #285):** 1 in 10 on every move, on any tile a player can walk on, and more often in wild growth; the same on every map. No quiet moves after a fight (#365). A step costs 1 energy on the larger scale, and running away 2 (#372). See [docs/design/world.md](../design/world.md) sections 5.2, 5.4 and 6.
5. **Soft-lock edge cases (`D-14`):** **Settled (`D-68`)**, see [docs/design/world.md](../design/world.md). The questions were:
   - Exactly which actions are disabled when XP drops below each unlock?
   - What happens if a player is standing inside a region that just became soft-locked?
   - What happens if a player removes a task *after* already spending that day's energy?
6. **Map-to-battle handshake (with Justin):** ~~What exact fields does the map pass when an encounter starts, and what does the battle system return when it ends?~~ **Written up (`D-67`)**, see [docs/design/world.md](../design/world.md) section 2. Waiting for Justin's yes on running away. **Entrances settled (#369):** what counts as one, and which one each rule uses, a loss included, is in section 1.1.
7. **Phone-first map polish:** ~~Support installing the web app to phone home screens, tap-to-walk with energy cost preview (not keyboard arrow keys only), and free fast-travel between already-unlocked region entrances so players don't pay a commute toll?~~ **Settled (`D-69`)**, see [docs/design/world.md](../design/world.md).
8. **Things gained through a false task (#161):** ~~A player ticks a false task, which opens a region. They gain something found only there, such as a creature. Then the task is removed. What happens to what they gained?~~ **Settled (#379):** every creature caught in that region is locked until the player has its level again. It stays in the collection but cannot fight or breed. Its children lock with it, and nothing is deleted. See [docs/design/world.md](../design/world.md) section 3.6. **Waiting for Justin's yes:** the rules for eggs, releasing, drafts and matches, on card #379.

## Your tasks

Tasks are not listed here (`D-58`). They are GitHub Issues, shown as cards on the [Project board](https://github.com/orgs/ESHKALABURGE/projects/1).

- **[Kristian's open tasks](https://github.com/ESHKALABURGE/ancestra/issues?q=is%3Aopen+label%3A%22owner%3A+kristian%22)**
- Start with one whose "Needs first" issues are all closed.

## Technical notes (for Kristian's AI)
- **Why `D-53` stack stays $0/month:** Cloudflare Pages supports GitHub organization repos natively, serves Vite static assets at `0ms` Worker CPU (avoiding Cloudflare's 10ms free SSR limit), gives unlimited bandwidth/dashboard members and 500 builds/mo with PR previews. Convex Free never pauses for inactivity, includes 1M function calls/mo, 6 team members, free 5-day isolated PR preview deployments, reactive real-time sync, Convex Auth, and 1M free scheduled functions (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and each player's daily reset (`D-78`).
- **Mobile UX (later, not version 1 — `D-69`):** PWA `manifest.json`, tap-to-walk, terrain sub-zones / Fog-of-War discovery %.
