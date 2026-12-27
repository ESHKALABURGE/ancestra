# Group Meeting Agenda (`docs/MEETING_AGENDA.md`)

> **This is the ONE place for group-wide decisions and changes that need all four of us (Kristian, Jasper, Justin, and Jason) to decide together in a meeting.**
>
> **Rules for all four AIs (`CLAUDE.md`):**
> - If a question belongs to **one owner**, do **NOT** put it here — put it in that owner's brief (`docs/briefs/<owner>.md`).
> - If a decision affects **everyone** (V1 scope, shared rules, milestone order, reopening a group decision in `DECISIONS.md`, or a cross-owner tie), add **one short plain-English item** here.
> - Each item here has one matching `type: group vote` issue so it shows on the board. The issue links here and does not repeat the options. Close it when the item is settled.
> - Once we decide an item in a meeting: add a new decision file under [docs/decisions/](decisions/README.md) (which auto-updates [DECISIONS.md](../DECISIONS.md) on merge), update the single canonical file affected, and **delete the settled item from this file** so this agenda stays clean.

---

## Waiting for Our Next Meeting

### 1. Move the Honesty Feed (M5) up right after Milestone 1? *(Priority: P2 — Nice early win)*
- **The idea:** Right now, the Honesty features (objections, replies, notifications, disputed %) are scheduled at Milestone 5. If we build them right after Milestone 1 (task-ticking + feed), all four of us can start using the real-life habit app live together from Week 1 while the map and battles are being built.
- **Options:**
  - **A (Recommended):** Move Honesty up to Milestone 1.5 so we can playtest real-life logging immediately.
  - **B:** Keep the current milestone order (`M1 -> M2 -> M3 -> M4 -> M5`).
- **Needs:** All four to agree (changes milestone order in `docs/V1_PLAN.md`).

### 2. Reopen `D-06` to allow a next-morning XP-only grace window? *(Priority: P3 — Preference)*
- **The idea:** Since the day resets at midnight PH time (`D-43`), someone who finishes a late-night workout and forgets to tick the box before sleeping currently loses credit permanently. Allowing yesterday's forgotten tasks to be ticked until **12:00 PM PHT the next morning for 100% XP and 0% Energy** protects real-life motivation without allowing anyone to hoard or delay Energy.
- **Options:**
  - **A:** Add a next-morning noon grace window (`100% XP / 0% Energy`, single config setting).
  - **B:** Keep strict midnight same-day logging (`D-06` unchanged).
- **Needs:** All four to agree (modifies `D-06`).

### 3. Add a "Saved-Team PvP" bridge before Live PvP? *(Priority: P3 — Preference)*
- **The idea:** Live online PvP (Milestone 6) is the hardest feature to build. Letting players challenge each other's saved 3-creature squads (controlled by the wild-battle AI from Milestone 3) takes very little extra code, unlocks early family bragging rights, and works even when we are free at different hours.
- **Options:**
  - **A:** Add Saved-Team PvP as an early step before Live PvP (Milestone 6a -> 6b).
  - **B:** Keep V1 strictly Live PvP only (`D-33` unchanged).
- **Needs:** All four to agree (adds a small mode to V1 scope).

### 4. Add a penalty when removing a task locks a region you are standing in? *(Priority: P3 — Preference)*
- **The idea:** `D-12` keeps disputes cosmetic, with no penalties. Kristian suggests a penalty, agreed as part of the objection system, when removing a task drops a player below a region's level while they are inside it. They already lose the XP, are moved out, and owe any energy they spent (`D-68`).
- **Options:**
  - **A:** Add a penalty. The group also decides what it is.
  - **B:** Keep `D-12` unchanged: no penalty beyond `D-68`.
- **Votes so far:** Justin: B.
- **Needs:** All four to agree (modifies `D-12`).

### 5. Make the repository public? *(Priority: P1 — unblocks #10)*
- **The idea:** On GitHub's free plan, `main` and `develop` can only be protected if the repo is public. Kristian is in favour, only if all four agree (`D-70`).
- **What strangers would see:** every plan, card, comment and first name, and the personal email addresses of three of us in the commit history. A check on 2026-12-26 found no passwords or keys. Copies made while it is public cannot be taken back.
- **Options:**
  - **A:** Yes, go public and turn on protection straight away.
  - **B:** No, stay private and rely on trust.
- **So far:** no objections at the merge meeting on 2026-12-27. Each person still writes a yes on the pull request before it is switched.
- **Needs:** All four to agree. One no means it stays private.

### 6. Switch new decisions to one file per decision (`docs/decisions/`)? *(Priority: P1 — Issue #188)*
- **The idea:** Having all four AIs edit the bottom line of `DECISIONS.md` with hand-typed `D-XX` numbers causes constant merge conflicts and manual cleanup whenever parallel pull requests are open. Instead, freeze `D-01`–`D-83` as history, record every new decision as its own dated file under `docs/decisions/YYYY-MM-DD-<short-topic>.md`, and let GitHub Actions automatically refresh the index at the bottom of `DECISIONS.md` on merge into `develop`.
- **Options:**
  - **A (Recommended — Industry Standard ADR Pattern):** Add `docs/decisions/` + auto-generated `DECISIONS.md` index workflow. Zero `DECISIONS.md` merge conflicts forever, and all four AIs still read one master index at startup.
  - **B:** Keep hand-editing `DECISIONS.md` and resolving numbered-row merge conflicts manually.
- **Needs:** All four to agree (updates `CLAUDE.md` decision-logging workflow).
