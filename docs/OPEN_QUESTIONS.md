# Open Questions & Team Handoff Notes

> **How to use this file:**
> During our pre-code plan review (2026-12-26), we spotted helpful design questions and edge cases across the whole game. Instead of making one person decide everyone else's area, every question lives below under **the owner who has final say**.
>
> **For each owner & their AI:** Read **only your own section** (plus "For All Four" when we sync). Decide each item at your own pace, record locked decisions in [DECISIONS.md](../DECISIONS.md) (or your design doc under `docs/design/`), and check the box off here!
>
> *Everything in the top sections is written in plain English. Technical notes for Kristian and the AIs sit cleanly in the [Technical Appendix](#technical-appendix-for-kristian--everyones-ais) at the bottom.*

---

## For Kristian (Engine, World & Infrastructure)

### P0 — Setup Checks (Right Now)
- [ ] **Flip repo visibility to Public & add safety locks:** As of 2026-12-26 19:23 PHT, `ESHKALABURGE/ancestra` still showed **Private** with `main` and `develop` unlocked. Double-check GitHub Settings -> Danger Zone -> Change visibility, then enable branch protection on `main` and `develop`.
- [ ] **Invite Jason to GitHub:** Justin (`justincimafranca10`) already has Write access, and Jasper (`AcidTCell`) has Admin access. Jason does not appear as a member or pending invite yet—send him a Write invite once you have his GitHub username.
- [ ] **Set up Cloudflare Pages + Convex Free accounts (`D-53`):** Connect Cloudflare Pages to `ESHKALABURGE/ancestra` for automatic preview links, create our Convex Free project (invite Jasper, Justin, and Jason—free tier supports up to 6 members), and keep secret names in `.env.example`.

### P2 — Iterate Safely Later (World & Soft Lock)
- [ ] **Phone-first map experience:** Most of us will tick off Tennis, Golf, Running, and Cooking on our phones. Worth making the app easy to save to our phone home screens and letting players **tap where they want to walk** (showing the Energy cost before moving), not keyboard arrow keys only.
- [ ] **Free Fast-Travel between unlocked regions:** Walking 15x15 regions costs Energy per step, which feels great when exploring—less fun when paying a "commute toll" walking across 4 old zones just to reach zone 5. Consider making jumps between already-unlocked region entrances **free**.
- [ ] **Two Soft-Lock safety checks (`D-14`):**
  1. What if someone deletes a task and drops below the Total Level for the region they're currently standing in? *(Suggestion: automatically teleport their character safely back to the starting entrance; keep all caught creatures.)*
  2. What if someone ticks a task, spends all that day's Energy walking around, and *then* deletes the task? *(Decide whether to ignore it or deduct from tomorrow's Energy.)*
- [ ] **Project management housekeeping (whenever convenient):** Add the custom GitHub labels from `CLAUDE.md` and fix the `"Ansestra"` typo in the GitHub repo description.

---

## For Justin (Battles, Systems, PvP & Tournament)

### P1 — Lock Before Building Core Gameplay
- [ ] **How Speed works in battle (`D-15`, `justin.md` Q2):** Confirm whether Speed works like full Summoners War (**speed-bar lapping**, where fast creatures fill a meter faster and can take *two* turns before a slow creature goes once) or **1 turn per round sorted by Speed**.
- [ ] **Agree on 10–12 reusable skill "LEGO blocks" (with Jason):** Before Jason writes dozens of skills, lock a short menu of core battle effects (damage, multi-hit, heal, shield, poison/burn, stun, speed boost/pushback, stat buff/debuff, cleanse, cooldowns) so you build the battle engine once and Jason can mix-and-match freely.

### P2 — Good Polish (Decide While Designing Each System)
- [ ] **Day-1 welcome smoothness:** Starting with 1 creature (`D-30`) and daily Energy can make Day 1 feel slow. Consider a quick Day-1 onboarding flow (e.g., first 1–2 easy 1v1 starter encounters with boosted capture odds) so everyone builds a 3-creature team smoothly.
- [ ] **Preventing infinite clone breeding (`justin.md` Q8):** Consider a breeding limit per creature (or slightly rising Energy cost per breed) plus a way to release extra creatures so collections don't bloat with identical clones.
- [ ] **Friendly capture gamble hints (`D-19`, `justin.md` Q4):** Even with exact percentages hidden, consider showing qualitative hints (*Low / Fair / High / Almost Guaranteed*) plus gentle bad-luck protection so spending a full workout's Energy on a gamble still feels fair.

### P3 — Preferences (Decide Anytime)
- [ ] **PvP turn timer length (`justin.md` Q11):** Because each of the 6 creatures takes its own turn one at a time, a 3v3 fight has ~25–30 turn prompts—recommended **15–20 seconds** per turn so matches stay exciting.
- [ ] **Optional early PvP bridge (group call later):** Fighting each other's saved 3-creature squads (controlled by the wild-battle AI) is much faster to build than Live PvP and works even when we're free at different hours.

---

## For Jason (Creatures & Skills)

### P1 — Lock Before Designing All Your Skills
- [ ] **One shared "Mr. Potato Head" creature body layout (with Jasper):** Since every skill adds a visible body part that must fit *every* class (`D-23`), confirm that all classes share **one common body layout** (same attachment spots for all 5 body slots—classes look distinct through colors, textures, markings, and style) so every part fits cleanly onto every cross-bred creature.
- [ ] **10–12 reusable skill "LEGO blocks" (with Justin):** Pick the core list of battle effects you want to mix and match across skills so Justin builds clean support for all of them upfront.

### P3 — Preferences & Flavor Calls
- [ ] **Class tie-break (`jason.md` Q10, with Justin):** With 5 genes, `2-2-1` and `1-1-1-1-1` splits have no majority. Choose whether that creates a balanced **Hybrid / Chimera** class or if one main body slot (like Head/Core) breaks the tie—plus whether Purity (`5/5`, `4/5`, `3/5`) scales the class stat bonus.
- [ ] **V1 skill count (`D-21`, `D-24`):** Worth checking if **5 classes x 5 slots x 2 skills = 50 base skills (+50 EX)** feels like a crisper V1 launch target than 100+ (50 base skills already creates **100,000 unique creature combinations**!).

---

## For Jasper (Real World, Economy, UI & Art)

### P1 — Next Up in Your Owner Brief (`docs/briefs/jasper.md`)
- [ ] **Set the Daily Energy Maximum (`jasper.md` Q3):** Choose `MAX_DAILY_ENERGY` (recommended: `100` Energy/day so every cost reads like a percentage) so Kristian and Justin can price steps, capture gambles, breeding, and PvP wagers.
- [ ] **Design Running end-to-end as the pattern skill (`jasper.md` First Task #1)**, then the other 4 skills + Lv 1–99 curve (`content/economy.json`, `content/skills/*.json`).
- [ ] **Ship the 6-piece Starter UI Kit (`apps/web/src/ui-kit/`, `D-48`)** right after Kristian scaffolds `apps/web/`, so nobody is blocked building plain screens.
- [ ] **Lock the unified creature body layout (with Jason)** before drawing real creature parts.

### P2 — Skill Balance Polish
- [ ] **Keep Survival eating vs. Cooking strictly separate:** E.g., Cooking = preparing meals / recipes; Survival = hydration, sleep consistency, and clean-eating habits independent of cooking—zero double-counting.
- [ ] **Keep Golf & Tennis fair on non-court days:** Include zero-equipment at-home micro-tasks (putting/swing drills, wall rallies) and tune Total Level unlocks so nobody gets stuck.
- [ ] **Snappy early level curve:** Make Levels 1–20 progress quickly for early momentum, with Levels 21–99 as the long-term climb.

---

## For All Four (Optional Group Votes — P2/P3, No Rush)

- [ ] **Move Honesty (M5) up right after M1 (`M1.5`)?** Getting the shared feed, objections, replies, and notifications live right after task-ticking lets all four of us start using the real-life habit tracker together from Week 1 while the map and battles are being built!
- [ ] **Reopen `D-06` with a noon next-morning XP-only grace window?** Allows ticking yesterday's forgotten late-night tasks until 12:00 PM PHT for **100% XP and 0% Energy** (zero Energy hoarding, real-life habits never go uncredited).
- [ ] **Add Async Squad PvP before Live PvP?** Fighting each other's saved squads (computer-controlled) as a fun early milestone before Live PvP.

---

## Technical Appendix (For Kristian & Everyone's AIs)

- **Why `D-53` (`Vite + React SPA on Cloudflare Pages + Convex Free`) replaced `Next.js + Vercel Hobby + Supabase Free` (verified 2026-12-26):**
  - *Vercel Hobby* does not natively connect GitHub Organization repos (`ESHKALABURGE`), triggering Vercel Pro ($20/member/mo) unless hacked via personal CLI tokens.
  - *Supabase Free* pauses projects after 7 days of inactivity, includes 0 free database preview branches (PR previews share live prod DB), has no automated backups, and lacks stateful turn-timeout timers for Live PvP (`D-34`).
  - *Cloudflare Pages + Vite React SPA* compiles to static assets (`0ms` Cloudflare Worker CPU—avoiding the 10ms free CPU `Error 1102` risk of Next.js/OpenNext on Cloudflare), natively supports GitHub Orgs, unlimited bandwidth, unlimited dashboard members, and 500 builds/mo with PR previews.
  - *Convex Free Starter* never pauses for inactivity, provides 1M function calls/mo, 500 MB DB, 1 GB file storage, up to 6 team members free, 5-day isolated PR preview deployments, reactive real-time sync, Convex Auth (Google OAuth / Resend magic links), and up to **1,000,000 free scheduled functions (`ctx.scheduler.runAfter`)**—handling 15–20s PvP turn timeouts, disconnect forfeits, breeding hatch timers (`D-27`), and midnight PHT resets (`D-43`) natively.
  - *Vendor lock-in safeguard:* All deterministic game math stays in pure framework-free TypeScript (`packages/game-rules/`) and all content in JSON (`content/`).
- **Automated PR CI Gate (Kristian's M0 scaffold):** Run `typecheck` + `vitest` + Zod JSON schema validation for `content/` + (later, Jasper) PNG `512x512` dimension/transparency validator on every PR into `develop`.
- **Art Pipeline Spec (Jasper's P1 track):** Fixed `512x512` transparent PNG canvas with identical 5-slot socket anchor coordinates across all classes; EX visuals rendered procedurally via CSS/Canvas rim-glow/prismatic shaders + idle breathing/hit-shake animations (`D-26`).
- **Starter UI Kit (`D-48`, Jasper's P1 track):** Minimal 6-primitive unstyled/lightly-tokenized kit (`PageShell`, `Card`, `Button`, `Badge`, `StatBar`, `CreatureCanvas`) under `apps/web/src/ui-kit/`.
- **Mobile World UX (`kristian.md` P2):** PWA `manifest.json` + Tap-to-Walk (A* pathfinding with Energy cost preview) + free Fast-Travel between unlocked region entry points + terrain sub-zones / Fog-of-War discovery %.
