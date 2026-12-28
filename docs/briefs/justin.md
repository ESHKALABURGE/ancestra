# Brief: Justin, real life, battles, systems, PvP and tournament (`@justincimafranca10`)

> **Single Source of Truth (`D-57`)** for Justin's folders and open questions. Justin's tasks live on the board (`D-58`).

## Your folders
- `content/economy.json`, `content/skills/` and `content/quests/` (the real-life side, since 28 December)
- `packages/game-rules/` (pure, deterministic TypeScript rules with Vitest tests — zero web or DB code)
- `content/encounters/` (wild encounter tables & bosses, once Jason's creatures exist)
- Plain working screens for battles, capture, breeding, PvP and tournaments under `apps/web/src/screens/` (built using Jasper's `ui-kit/`, styled by Jasper later per `D-48`)

## Copy-paste prompt to start your AI
> `I am Justin. Pull latest develop, read CLAUDE.md, DECISIONS.md, docs/V1_PLAN.md, docs/MEETING_AGENDA.md, and docs/briefs/justin.md. Walk me through my next unblocked task one question at a time.`

## Finished looks like
- A battle system as plain TypeScript rules with tests (`packages/game-rules/`): up to three per side (any team size 1–3 vs 1–3), speed order, player picks every move and target, server plays the wild side.
- A plain battle screen (`apps/web/src/screens/`). Jasper styles it afterwards.
- Capture: dice roll after a win. Every try costs energy, with an optional energy gamble that improves hidden odds.
- Breeding: any two creatures, energy cost, hatch timer (powered natively by Convex scheduled timers, `D-53`), inheritance of five genes.
- EX progress from wins against wild creatures.
- Live PvP: challenge, agreed wager, timed turns (powered by Convex scheduled timers), skipped turns, forfeit, win and loss record.
- A tournament the group can start by hand.
- Six skills (Tennis, Golf, Running, Survival, Cooking, Strength), each with several activities, as data files under `content/skills/`. Strength is built but still proposed (`docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`).
- Tick-box tasks for each skill in three rhythms: daily tasks award fixed XP and energy (with no daily energy cap, `D-59`); weekly tasks, monthly tasks and quests award larger XP and unlock progress only (`D-52`).
- Quests as one-time goals under `content/quests/`.
- A level curve from 1 to 99 and a table of what each total level unlocks.
- The single economy file (`content/economy.json`, `D-47`): every XP and energy amount, every energy cost, every unlock level.
- Later, once Jason's creatures exist: encounter tables per region, and the public limits for the first boss. An AI writes the boss itself and seals it (`content/encounters/`, `docs/design/battle.md` section 3.5).

## Already decided
D-15 to D-19 (battle shape, no automation, wild groups, bosses, capture by roll), D-25 (EX), D-27 (breeding), D-29 (full heal, no items), D-33 to D-36 (live PvP, timer, wagers, tournament), D-44, D-45, D-46 (roles), D-47 (one economy file, Justin's since 28 December), D-48 (plain screens), D-49 (systems adapt to Jason's skills), D-52 (daily-only energy), D-53 (Convex handles live updates + server timers), D-54 (you have final domain sign-off in your area), D-56 & D-57 (per-owner folders and Single Source of Truth docs).

**The game loads Jason's real classes** from `content/classes/`, through `convex/classes.ts` (#109). The placeholder classes stay only in tests.

## Ask them
1. ~~**Battle damage formula (with Jason):** How do creature stats and a skill turn into damage?~~ **Settled by Jason (`#28`, `docs/decisions/2026-12-27-damage-formula.md`):** strength × Attack ÷ Defense, with every bonus added up and applied once. Built in #348.
2. ~~**Speed & turn order (`D-15` — P1 lock before coding):** Does Speed use full Summoners War **speed-bar lapping** (faster creatures fill a meter faster and can act *twice* before a slow creature goes once) or **1 turn per round sorted by Speed**? How are speed ties broken, and can turn order shift mid-fight?~~ **Settled (`D-61`, `#21`):** a speed meter where faster creatures act more often, no creature takes a third turn before every living creature has had one (counted afresh each cycle since #267), ties broken by a fixed ladder, and skills may change Speed or move turn bars (`docs/design/battle.md`).
3. ~~**10–12 reusable skill "LEGO blocks" (with Jason — P1):** Before Jason writes dozens of skills, agree on a clean menu of reusable battle effects (damage, multi-hit, heal, shield, poison/burn, stun, speed shift, stat buff/debuff, cleanse, cooldowns) so your battle engine handles all skills cleanly without bespoke one-off hacks.~~ **Settled (#22):** a menu of 13 effects, one or two per skill, with no stacking and sudden death for long fights. See `docs/design/battle.md` section 7.
4. ~~**Wild AI:** How does the server choose moves and targets for wild creatures?~~ **Settled (`D-62`, `#23`):** each encounter has a sharpness from 0 to 1 (the chance of a smart choice over a random one) and each wild creature has a behaviour style that says what smart means for it (`docs/design/battle.md`).
5. ~~**Capture roll & fair feel (`D-19`):** How does capture difficulty become a die threshold, how much does each unit of extra energy help, and should we show qualitative hints (*Low / Fair / High / Almost Guaranteed*) + gentle bad-luck protection so spending a whole workout's energy feels fair?~~ **Settled (#53):** one roll per creature; up to three boosts, each dearer than the last, under a ceiling below 100%; a one-word hint (Slim, Fair, Good, Strong); no bad-luck protection; a capture modifier on each encounter table. See `docs/design/capture.md`.
6. ~~**Breeding inheritance (`D-27`):** How do five genes pass from two parents (per slot coin flip, or richer)? Are there hidden genes that can surface in offspring (like Axie)? How often does mutation happen, and to what?~~ **Settled (`D-64`, `#55`):** a 50/50 coin flip per slot, no hidden genes, and a small chance of mutation to a same-class skill of the same tier or lower, never a rare one. See `docs/design/breeding-ex.md`.
7. ~~**Breeding limits & roster hygiene (P2):** What limits breeding so nobody infinitely clones two perfect creatures (a breed cap per creature, rising energy cost, cooldown, or only energy)? Should players be able to release extra creatures?~~ **Settled (#56):** five breeds per creature, a mutation chance that rises with the breed count, five nests, and release for nothing in return. See `docs/design/breeding-ex.md` section 3.
8. ~~**Hatch timer:** How long is the hatch timer, and can anything shorten it?~~ **Settled (#56):** 24 to 72 real hours, longer the rarer the parents' genes; nothing shortens it. See `docs/design/breeding-ex.md` section 3.4.
9. ~~**EX progress (`D-25`):** How many points per wild win, how is the gene chosen, and how is progress scaled so farming weak encounters is not the best route?~~ **Settled (`D-65`, `#57`):** each encounter has its own EX value; a wild win adds it to one random not-yet-EX gene on each creature in the team; about 20 wins per gene at the home region's value. See `docs/design/breeding-ex.md`.
10. ~~**Day-1 welcome smoothness (P2):** Since players start with 1 creature (`D-30`) and daily energy, should there be a quick Day-1 onboarding flow (e.g., 1–2 easy 1v1 starter encounters with boosted capture odds) so everyone reaches a 3-creature team smoothly?~~ **Settled (#52):** no special first-day rule; the starting maps are easier through their encounter tables (a capture modifier and gentler groups). See `docs/design/battle.md` section 2.5.
11. ~~**Live PvP timers & reconnects (`D-34`):** How long is one creature's turn *(recommended: 15–20 seconds since a 3v3 fight has ~25–30 individual turn prompts)*, how many skips before forfeit, and how long may a player be disconnected?~~ **Settled (`D-72`, `#60`):** 30 seconds a turn, three timed-out turns in a row forfeit, and a dropped connection gets no pause. How a challenge, wager and team draft work is `D-73` (`#61`). See `docs/design/pvp.md`.
12. ~~**Tournament format (`D-36`):** Round robin among four, then a final, or bracket?~~ **Settled (#64):** everyone plays everyone once, then a final between the top two; ordinary live matches with no wager and no prize. See `docs/design/pvp.md` section 3.
13. ~~**Class tie-break (with Jason):** What happens on a `2-2-1` or `1-1-1-1-1` gene split?~~ **Settled by Jason (`#25`, `docs/decisions/2026-12-27-when-a-creature-is-a-wanderyn.md`):** fewer than three matching parts makes a Wanderyn, which counts as 0 matching parts for breeding.
14. ~~**Map-to-battle handshake (with Kristian):** Exact payload passed between the map and battle engine.~~ **Settled (`D-67`, `#32`):** Kristian wrote the hand-off in `docs/design/world.md` section 2 and Justin agreed. The battle side, including running away, is in `docs/design/battle.md` section 4.
15. ~~**Quests & Perks (#16):** What are the one-time quests, and are perks in V1 or left for later? (Jasper's question 7 until 28 December.)~~ **Settled (`docs/decisions/2026-12-28-quests-are-one-time-firsts-no-perks-in-v1.md`):** 25 real-life firsts, five for each skill, that pay XP once (30 with Strength). No perks in V1. Weeks start on Monday and months on the 1st. See `docs/design/economy.md` sections 3.7 and 3.8.
16. ~~**XP and energy of the other four skills (#14, #76 to #78):** Which XP and energy do the tasks of Tennis, Golf, Survival and Cooking give, on the same scale?~~ **Settled (`docs/decisions/2026-12-28-real-life-skills-work-like-osrs.md`):** harder tasks pay more XP. Running was redone the same way. The first version paid 115 energy for a full day in every skill. The proposal for six skills (`docs/decisions/2026-12-28-six-skills-and-three-month-goals.md`, not yet agreed) pays more energy for harder steps, and not the same in every skill. It also changes the activities and the number of tasks in 17 and 18. See `docs/design/economy.md` section 3.
17. ~~**Activities per skill:** Which activities does each skill have?~~ **Settled (same decision):** Running has Run and Body care, Tennis and Golf have Practice and Play, Survival has Water, Sleep, Food and Steps, and Cooking has Cook and Kitchen. Tennis and Golf have practice at home from level 1, and one meal never counts in both Survival and Cooking.
18. ~~**Tasks per rhythm:** How many daily, weekly and monthly tasks?~~ **Settled (same decision):** 11 to 13 daily tasks for each skill that open by level, four weekly and two monthly ones that count days and pay XP only.

*Every energy cost (capture gambles, breeding, PvP wager caps) goes into `content/economy.json`, which is Justin's since 28 December (`D-47`). There is no daily maximum (`D-59`), so set each cost against the yardstick of 500 energy. A typical day brings less: about 195 with Survival and Running, and 425 with all six skills (`docs/design/economy.md` section 1.2).*

*(Note: Optional group idea for an early Saved-Team PvP bridge before Live PvP lives in [docs/MEETING_AGENDA.md](../MEETING_AGENDA.md).)*

## Your tasks

Tasks are not listed here (`D-58`). They are GitHub Issues, shown as cards on the [Project board](https://github.com/orgs/ESHKALABURGE/projects/1).

- **[Justin's open tasks](https://github.com/ESHKALABURGE/ancestra/issues?q=is%3Aopen+label%3A%22owner%3A+justin%22)**
- Start with one whose "Needs first" issues are all closed.
