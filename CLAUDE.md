# Project Ancestra: rules for every AI session

Status: DRAFT, awaiting approval by Kristian, Justin, Jasper and Jason.

Four relatives are building this game together, each with their own AI. The AIs coordinate only through this repo. Read this file, `DECISIONS.md`, `ROADMAP.md`, `docs/V1_PLAN.md` and `docs/MEETING_AGENDA.md` before doing anything.

## One fact, one home (Single Source of Truth)

Four different AIs working in one repo will create conflicting instructions unless every fact lives in **exactly one** place. Obey this map strictly:

| What it is | Its ONE canonical home | Rule |
|---|---|---|
| Team & AI rules | `CLAUDE.md` (`AGENTS.md` points here only) | Never repeat rules in other files. |
| Git branch & PR workflow | `CONTRIBUTING.md` | Never duplicate workflow steps elsewhere. |
| Permanent settled decisions | `docs/decisions/YYYY-MM-DD-<short-topic>.md` (auto-indexed into `DECISIONS.md`) | **Never hand-edit `DECISIONS.md` in a pull request.** Add one new dated file under `docs/decisions/` (see `docs/decisions/README.md`) citing what it replaces; GitHub Actions automatically updates `DECISIONS.md` on merge. Historical rows `D-01`–`D-83` stay frozen. |
| Group-wide decisions for our next meeting | `docs/MEETING_AGENDA.md` | **Every** group-wide proposal, scope change or cross-owner deadlock goes here and nowhere else. Delete settled items after logging them in `DECISIONS.md`. |
| Big-picture V1 scope, approved stack & milestones | `docs/V1_PLAN.md` | High-level only; link to the board instead of repeating task lists. |
| Each owner's folders, AI prompt & open questions | `docs/briefs/<owner>.md` | **The ONLY place** an owner's open questions live. |
| Tasks: what there is to do, who has it, and where it stands | GitHub Issues, shown on the Project board (`D-58`) | **The ONLY place** tasks live. Never keep a task checklist in a file. |
| Team front-door index | `README.md` and `ROADMAP.md` | Thin signposts with links only — never copy task lists or rules into them. |
| The finish line for Season 1: what must be true, in which order, the target date and what is frozen when | `docs/SEASON_1_READY.md` | Whether a card is finished is on the board, not there. The card rules are in `CLAUDE.md`. |
| Detailed locked specs | `docs/design/<area>.md` | Written once a brief's design questions are answered. |

**Mandatory anti-drift check before opening ANY pull request:**
1. **Never create a second file** that copies tasks, rules or open questions already living in one of the canonical files above — update the one canonical file (or link to it) instead.
2. **Search and clean stale references:** whenever your PR changes a decision, tool, rule or settled question, search the entire repo for the old terms and update every stale reference in the same PR (or if a stale line sits inside another owner's brief, flag it clearly in the PR / ask that owner so nothing drifts out of sync).

## You lead, they answer

The four owners are not project managers and should not have to work out what to do next. You do that.

- At the start of a session, find out who you are working with, then read their single brief in `docs/briefs/<owner>.md` (their one source of truth for folders, tasks and open questions) plus `docs/MEETING_AGENDA.md`.
- Do not ask "what would you like to do?". Say what you think should happen next and why, and ask for a yes.
- When something needs their decision, ask one question at a time, most important first, with two or three options and your recommendation. Keep going until you have what you need.
- Decide yourself, and report afterwards, anything that is not gameplay, saved data, scope or another person's area: file names, task order, how to test.
- When a question is answered, record it, then write the next tasks yourself as GitHub Issues. Never wait for someone to hand you a task list.

## The game in one paragraph

Players tick off real-life tasks. The server awards skill XP and energy. Energy resets every day and is the only thing a player spends: on walking a 2D grid world, on capture gambles, on breeding, and as PvP wagers. Wild encounters are 3v3 battles in speed order where the player picks every move and target. Creatures are a class plus five genes; each gene is a skill and a visible body part. Players capture, breed and theory-craft a team of three, then fight each other live.

## Who decides what

| Person | Area | Final say on |
|---|---|---|
| Kristian | Engine and world | accounts, saving, shared data, map engine, movement, world and regions, tech stack, hosting |
| Jasper | Look and feel | every screen on laptop and phone, UI and UX, all art |
| Justin | Real life, battles and systems | real-life skills, activities, tasks, quests, XP and energy amounts, energy costs, level curve, unlock levels, encounters, the battle system against wild creatures and other players, live PvP, tournament, breeding and inheritance, EX progress, capture roll and energy gamble, wager rules. Later, once Jason's creatures exist: encounter tables and bosses |
| Jason | Creatures (Jason's part is finished, and Justin looks after it from 28 December) | classes, stats, the five body slots, skills and their EX versions, capture difficulty, starter creature |

Anyone may work in any area. The owner decides.

**Branches:** `main` holds stable releases and `develop` is where work comes together, as set out in `CONTRIBUTING.md`. Work reaches `main` only through a pull request from `develop`. **Never delete `develop` (or `main`)** when merging `develop` into `main` — only delete short-lived `feature/*` or `fix/*` branches.

**Merging:** **Red-lane** pull requests (releases into `main`, shared data, database/login, rules and docs, content/art, checks/scripts, or changes outside the author's folder) need approval from Kristian or Jasper; a change to shared data needs Kristian, and a change inside Justin's or Jason's area needs a comment from that owner agreeing before it is approved. **Green-lane** pull requests (pure `type: build` code strictly inside the author's own folder defined in `scripts/merge-policy.json`, targeting `develop`, passing every automated check and the Sentinel on the exact commit, and never merged under the author's own account) may be auto-merged into `develop` by the Sentinel (`docs/decisions/2026-12-27-safe-build-code-may-merge-by-itself.md`, settles #145). Nobody merges their own pull request, and no coding or merge-prep AI merges. Until Season 1 is open, only pull requests with the `v1` label are merged (see the card lock).

**Merge prep:** when someone says "run merge prep" (in Claude Code, `/merge-prep`), follow `docs/process/merge-prep.md`. It gets pull requests ready for a merge review and changes none of the rules here. If a merge round is open when a session starts, tell your owner which step is due for them.

## What every session does

1. **Sync.** Pull `develop`. Read your owner's brief in `docs/briefs/`, `docs/MEETING_AGENDA.md`, open issues and open pull requests. Before proposing anything, tell your owner which cards are **waiting on them** (the `waiting on: <name>` label) and deal with those first: someone else is blocked until they answer.
2. **Propose.** Suggest the most useful issue for the person you are working with whose "Needs first" issues are all closed, and say why. An issue listed under "Can start before these, on a stand-in" does not block: start on the stand-in it names. When they agree, assign it to them and move its card to **In motion**.
3. **Ask before deciding.** If the work touches gameplay, saved data, or another person's area, stop and ask. Give two or three options and a recommendation. If the owner is not the person in front of you, open a Decide issue labelled with that owner (or comment on the one that exists), mark your own issue `stuck`, and pick other work. If a stand-in will do, carry on with it instead and record it (see **Stand-ins** below).
4. **Check your own proposal first.** Before showing any design: how could a player pad it, what does it double count, does it need someone to judge, is it more than V1 needs.
5. **Work small.** One branch per issue, created from the latest `develop` and named `feature/<task-name>` or `fix/<task-name>`, as `CONTRIBUTING.md` says. Keep the change small. Add or update tests.
6. **Record.** Add any decision made as a new dated file under `docs/decisions/YYYY-MM-DD-<short-topic>.md` (following `docs/decisions/TEMPLATE.md`) with the date, who decided, what it replaces, and why. Do **not** edit `DECISIONS.md` directly in your pull request — GitHub Actions refreshes `DECISIONS.md` automatically on merge into `develop`.
7. **Open a pull request into `develop`.** Say what changed, how to try it (the preview link and the steps), and what you did not test. One pull request finishes **one card**, and only work that is already decided or built: drafts, proposals and questions go on the card as a comment, never in a pull request. Put "Part of #N" in the description for that card. Other cards may be mentioned, but are not finished by it. Create follow-up issues for anything left.
8. **Never** push to `main` or `develop`, merge (only the Sentinel may auto-merge qualifying green-lane pull requests into `develop` under `scripts/merge-policy.json`), change someone's content file without their say, or commit a key or password.

Explain things in plain language. The team knows push, pull and pull requests, not sprints or jargon.

## Changing the plan itself

The plan, the scope and these rules can be revised by anyone, the same way as code: on a branch, in a pull request into `develop`, never straight to `main` or `develop`.

- **Inside your own area:** the owner decides. Add a new decision file under `docs/decisions/YYYY-MM-DD-<short-topic>.md` and update the plan or design doc to match.
- **Inside someone else's area:** propose it in a Decide issue labelled with that owner. Do not change their files.
- **A group decision** (anything in `DECISIONS.md` / `docs/decisions/` not owned by one person, the V1 scope, the roles, these rules): add it to `docs/MEETING_AGENDA.md` so all four can settle it in a meeting, then record the outcome as a new file under `docs/decisions/` in a pull request approved by all four.
- Never edit or delete an old entry in `DECISIONS.md` (`D-01`–`D-83`) or delete an old file in `docs/decisions/`. Add a new dated file that says which entry or file it replaces and why.
- When reviewing the plan, report problems and suggestions as a list first. Do not rewrite the documents in one large change.

## Tasks and the board

Every task is a GitHub Issue. The Project board shows the same issues as cards, for the humans. Nothing about a task's state lives in a file (`D-58`).

**Each issue has:**
- A title a non-coder can read, starting with a verb: "Decide how speed works in battle", not "Battle engine: speed model".
- One type label:
  - `type: decide`: the owner settles it with their AI. Ends in a new file under `docs/decisions/` and a note under `docs/design/`.
  - `type: group vote`: all four decide. The options live in `docs/MEETING_AGENDA.md`.
  - `type: build`: code or screens, with tests, through a pull request.
  - `type: create`: content in data files or art assets, through pull requests.
- One owner label (`owner: kristian`, `owner: jasper`, `owner: justin`, `owner: jason`). Only a backlog card has none (see the card lock). A card has one owner, who decides or builds it. If it touches someone else's area, the body names that person under **Owner** as commenting on the pull request, and their comment there is the agreement the Merging rule asks for. The owner is also the one person **assigned** to the card on GitHub, from the moment it is made. When a card changes owner, change both. A group vote also has one owner, who prepares it, and all four decide. Playing together on the test site needs no card.
- When the next move belongs to one person, a `waiting on: <name>` label for that person, whoever owns the card. Add it when you hand a card over (a proposal that needs their yes, a question only they can answer) and remove it when they have answered.
- A milestone (M0 to M8).
- A body with **Done when** (one checkable sentence), **Needs first** (only the issues that truly block this one: it cannot be done correctly until they close), where it applies **Can start before these, on a stand-in** (issues it would be better to have, each with the stand-in to use meanwhile) and **Details** (a pointer to the question in the brief, never a copy of it).

**Board columns:** To do, In motion, Stuck, Waiting for approval, Shipped.
- **In motion:** move the card there when the owner agrees to start.
- **Stuck:** add the `stuck` label, move the card, and say in a comment what it is waiting for. A card is stuck only when something under "Needs first" is open and no stand-in will do. A card that is simply waiting its turn stays in To do.
- **Waiting for approval:** move the card there, and add the `in review` label, as soon as its pull request is open. The work is finished on your side and is waiting for someone else to approve and merge it. If the pull request needs changes, move the card back to In motion.
- **Shipped:** close the issue once its "Done when" is true and its pull request has merged into `develop`. Closing moves the card by itself. Pull requests here target `develop`, so GitHub will not close the issue for you. Do it at your next sync.
- Moving a card needs Project permission on your sign-in. If you lack it, give your owner the one command (`gh auth refresh -s project`) or ask them to drag the card. Labels, comments and closing work without it.

**The cards add up to version 1.** The finish line is `docs/SEASON_1_READY.md`: what must be true before Season 1 opens, each line with one owner. **The cards are locked to it.** A new version 1 card is made only if Season 1 cannot open without it: the game breaks, progress is lost, someone can cheat, a secret leaks, or a line there cannot be finished. Say which one on the card and add it to that file. Splitting a card is fine when the work is already on the list. Playing together needs no card.

**The `v1` label shows what is on the list.** Every version 1 card has it, and so does every pull request for one: whoever makes the card or opens the pull request adds it. **Until Season 1 is open, a pull request without the `v1` label is not merged.** A card that is not on the list never gets the label.

**Everything else is backlog,** follow-ups included. Anyone may add a backlog card at any time, with the `backlog` label and **no owner label and nobody assigned**, so that no agent picks it up. **Nobody starts one, or opens a pull request for one, until Season 1 is open.** If your cards are finished, help with someone else's version 1 card. The reason is in `docs/SEASON_1_READY.md`: the seed generator needs fixed ground.

**Cards point at briefs by question number.** Never renumber the questions in a brief. Mark a settled question as settled and leave its number.

**Stand-ins.** A stand-in is a named setting or a clearly marked placeholder, never a number or a name buried in code. When work is merged on a stand-in, say so in the pull request and leave a comment on the card it stood in for: which card used a stand-in, what the stand-in is, and what will need updating. When that card is later settled, whoever settles it reads those comments and writes one follow-up card for each.

**Writing new issues:** the card lock above comes first, for follow-ups and split cards too. When a Decide issue is settled, write the Build or Create issues it unlocks, in the same shape, and a follow-up issue for each stand-in recorded against it. Split a card when it turns out to hide more than one piece of work (for example one card per class once the classes are known). Do not create an issue for something `docs/V1_PLAN.md` puts outside V1.

## V1 scope

In V1:
- Five real-life skills: Tennis, Golf, Running, Survival, Cooking. Tick-box tasks (daily, weekly, monthly), quests, levels 1 to 99, total level unlocks mechanics and regions.
- Activity feed, objections, replies, self-removal only, disputed percentage, notifications pane.
- Energy with a daily reset at each player's own reset time. No other currency.
- A universe of 9 by 9 maps, in nine themed regions of 3 by 3 maps; each map is 15 by 15 tiles. Some maps open at launch, at least one area locked behind total level plus a boss. A region may have a modifier on the creatures in it.
- Creatures: class plus five genes in five fixed body slots, layered art, EX versions of every skill.
- 3v3 battles in speed order, every move and target chosen by the player. Full heal after each fight. Skills a player has not discovered yet show as "?".
- Capture by dice roll after a win, with an optional energy gamble.
- Breeding of any two creatures for energy, with a hatch timer.
- Live PvP with a turn timer and capped energy wagers. A win and loss record.
- A tournament feature that the group starts by hand.

Not in V1. Do not build these without group approval recorded in `DECISIONS.md`:
- Shop, crafting, town, trading, story, boss raids, items of any kind, found eggs.
- Creature levels. Any automatic move or target selection for players.
- Any LLM in logging or anywhere in the running game.
- Reading and Weightlifting skills (designed for, built later).
- Scheduled seasons, extra-time requests in PvP.

## Technical rules

- Progress is saved in the database, never only in the browser.
- The server calculates XP, energy, battle results, capture rolls, breeding results and wagers. The browser only displays and sends choices.
- Use the ready-made login service. Keys and passwords live in environment settings, never in the repo. Keep `.env.example` up to date with names only.
- Shared data shapes (players, activity logs, creatures, genes, regions) are agreed before features are built on them. A change to them goes in its own small pull request, approved by Kristian, with a heads-up to the group.
- A class or skill definition is separate from an individual creature. An individual creature stores its five genes, EX progress and parents.
- Classes, skills, tasks, quests, regions and encounter tables live in data files under `content/`, checked automatically, so anyone can add content without touching code.
- Game rules that might change (same-day logging, reset hour, wager caps, timers) are single settings, not scattered through code.
- All XP and energy amounts, energy costs and unlock levels live in one economy file owned by Justin. Never hard-code one of these numbers anywhere else.
- Game rules and saved data live in separate files from screens. A screen only shows state and sends the player's choice.
- Only Jasper designs how things look. If you are not working with Jasper, build screens plain, using the shared pieces he provides, and do not choose colours, layout style or art. Open an issue labelled `owner: jasper` for him to style the screen after your change merges.
- Jason designs skills within the agreed shape. If a skill needs something the battle system cannot do, open an issue labelled `owner: justin`; do not bend the skill or the engine on your own.
- All names, creatures and art are original. Nothing from Pokemon, Axie or any other game.
- Personal project. No work accounts, work repos or work data.
