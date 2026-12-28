# Group Meeting Agenda (`docs/MEETING_AGENDA.md`)

> **This is the ONE place for group-wide decisions and changes that need all four of us (Kristian, Jasper, Justin, and Jason) to decide together in a meeting.**
>
> **Rules for all four AIs (`CLAUDE.md`):**
> - If a question belongs to **one owner**, do **NOT** put it here — put it in that owner's brief (`docs/briefs/<owner>.md`).
> - If a decision affects **everyone** (V1 scope, shared rules, milestone order, reopening a group decision in `DECISIONS.md`, or a cross-owner tie), add **one short plain-English item** here.
> - Each item here has one matching `type: group vote` issue so it shows on the board. The issue links here and does not repeat the options. Close it when the item is settled.
> - Once we decide an item in a meeting: add a new decision file under [docs/decisions/](decisions/README.md) (which auto-updates [DECISIONS.md](../DECISIONS.md) on merge), update the single canonical file affected, and **delete the settled item from this file** so this agenda stays clean.

---

## Latest meeting

**27 December 2026, merge review of round #359:** [what we decided, and what each of us does next](meetings/2026-12-27-merge-review-round-359.md). Every AI reads it before starting new work. **Jasper was away, so his part is written as a catch-up,** with two things that need his yes or no.

---

## Waiting for Our Next Meeting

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

### 7. Agree on the rules that feed the Season 1 seed *(before the seed runs, #507)*
- **The idea:** Just before launch an AI generates a secret world, so that none of us has seen the skills, maps, rare creatures or boss we will play with (`docs/design/season-seed.md`).
- **What we settle in one sitting:** what is generated and what stays the same, how even the classes are, how strong skills and hidden combinations may be, and how hard the boss is. Justin's AI brings one page with what the computer-played fights and our own playing showed, and a suggestion for each.
- **What it changes:** parts of `D-49`, `D-62`, `D-66` and `D-83`, for the live Season 1 world only. They stand until we agree.
- **Needs:** All four to agree.

### 8. Justin looks after the creatures from now on? *(#519)*
- **The idea:** Jason's part of version 1 is finished. What is still open about classes, stats, skills, capture difficulty or the starter creature would be Justin's to settle, so nobody waits. What Jason designed stays as it is, and Jason can still propose changes.
- **Options:**
  - **A:** Yes. The row in `CLAUDE.md` changes, and the proposal in `docs/decisions/2026-12-28-creatures-move-to-justin.md` counts.
  - **B:** No, Jason keeps deciding about creatures.
- **Needs:** All four to agree.
