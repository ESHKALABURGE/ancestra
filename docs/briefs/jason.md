# Brief: Jason, creatures and skills

> **Single Source of Truth (`D-57`)** for Jason's folders and open questions. Jason's tasks live on the board (`D-58`).
>
> *Note for Jason's AI: Jason is new to working with AI. Go slowly, explain every step in plain everyday English (no technical jargon), and show him how to read a pull request. His work is pure game design notes and data files — nothing he edits can break the engine.*

**How to work with Jason (for his AI):**
- Do every git step yourself: the branch, the saving, the push and opening the pull request. Hand Jason only a link to read, and say in one sentence what it is.
- For a creative question, never leave him with a blank page. Offer three worked examples he can react to, and say which one you would pick.
- Keep each session to one card.
- End every session by telling him what was decided, what you saved and where, and what comes next time.
- He does not need to run the app on his laptop to do any of his design work.

## Your folders
- `content/classes/` (one clean data file per creature class with its skills and EX versions)
- Creature design notes under `docs/design/` (e.g., `docs/design/creatures.md`)

## Copy-paste prompt to start your AI
Open this repo's folder in your AI app first, so it can read the rules by itself. Then send:

> `I'm Jason. I'm new to this and I'm not a programmer. Tell me in plain words what this game is and what my job is, then ask me your first question.`

## Your first three sessions (for Jason's AI: follow this order)

| Session | Card | Question below | Why this order |
|---|---|---|---|
| 1 | #17 Decide the creature classes and their themes | 1 | The creative start. It needs nothing from anyone, and most other cards build on it. |
| 2 | #18 the stat list and class bonuses, then #20 the five body slots | 2, 3 and 5 | Short, concrete, and they unlock the art and the first full class. |
| 3 | #22 Agree the menu of skill effects | 7 | Justin's proposal is waiting on the card. Jason can judge it far better once he knows his classes. |

Card #22 is marked as waiting on Jason, and `CLAUDE.md` says to show those first. For these three sessions only, tell him in one sentence that it exists and hold it until session 3. After that, go back to the normal order in `CLAUDE.md`. Where each card stands is on the board, not here.

## Finished looks like
- Five to seven creature classes, each with a name, theme and stat bonus, saved as data files under `content/classes/`.
- The full list of stats every creature has (Speed is one).
- Five named fixed body slots (shared cleanly across all classes).
- For every class, its full launch skill set: name, body slot, what it does, and its stronger EX version.
- A clear rule for what sets a wild creature's capture difficulty.
- The starter creature every new player receives.
- All names, creatures and ideas 100% original (`D-42`).

## Already decided
D-15, D-16 (3v3, speed order, player picks move and target), D-20 to D-23 (no species; class plus five genes; class by majority; purity; five fixed body slots), D-24 (all launch skills complete at launch), D-25 (no creature levels; EX versions), D-28 (rare skills in deeper regions), D-30 (start with one creature), D-45 (teams of one to three), D-46 (bosses and encounter tables sit with Justin later), D-49 (you design freely; systems adapt), D-54 (you have final domain sign-off on creatures & skills), D-56 & D-57 (per-owner folders and Single Source of Truth docs).

## Ask them
1. ~~**Classes & themes:** How many classes (5 to 7), and what is each class's theme and vibe?~~ **Settled (`#17`, `docs/decisions/2026-12-27-creature-classes.md`):** six classes descended from the First Six, plus the Wanderyn for mixed creatures (`docs/design/creatures.md`).
2. ~~**Creature stats:** What stats does every creature have, besides Speed?~~ **Settled (`#18`, `docs/decisions/2026-12-27-creature-stats.md`):** Health, Attack, Defense, Speed and Luck (`docs/design/creatures.md` section 3).
3. ~~**Class bonuses:** What stat bonus does each class give, and does Purity (`5/5`, `4/5`, `3/5`) scale that bonus?~~ **Settled (`#18`, same file):** one bonus per class, growing in even steps at 3, 4 and 5 matching parts. A Wanderyn gets none.
4. **Individual creature stats:** Where do one creature's own stats come from? (If only from class, every creature of a class is identical. One simple option: each of the 5 genes adds a bit of its own class's stats.) *(As it stands after `#18`, two creatures of the same class and purity have the same stats and differ only in their skills. Whether that is enough is still open.)*
5. ~~**The five fixed body slots:** What are the five body slots called?~~ **Settled (`#20`, `docs/decisions/2026-12-27-five-body-parts.md`):** Crown, Eyes, Arms, Mantle and Tail (`docs/design/creatures.md` section 2). Each class has its own body shape and every part is drawn once (`D-83`); where the parts attach is agreed with Jasper in `#26`.
6. **Skills per class (P3 scope check):** How many skills does each class have in each slot? *(Tip: 6 classes x 5 slots x 2 skills per slot = **60 base skills + 60 EX** already creates **about 248,000 different creature combinations** — worth deciding whether ~60 feels crisper for V1 launch than 100+.)*
7. **The menu of skill effects (agree with Justin, card #22):** What can a skill do? Justin's proposal is written out in full on card #22: thirteen effects, one or two per skill, with the rules for each. React to it there: say yes, or say what to add, cut or change. If a skill you want later needs something the menu cannot do, open an issue labelled `owner: justin` (`D-49`).
8. ~~**EX upgrades (`D-25`):** How much stronger is an EX skill than the normal one? One general rule for all skills, or custom per skill?~~ **Settled together with question 9 (`#24`, `docs/decisions/2026-12-27-ex-extension-and-skill-waiting-times.md`):** the same skill with one extension of its own, slightly stronger. A creature can use all five skills, and rarer ones wait longer (`docs/design/creatures.md` section 4).
9. ~~**Using skills in battle:** Can a creature use all five of its skills in battle, and is there any limit such as a cooldown?~~ **Settled (`#24`, `docs/decisions/2026-12-27-ex-extension-and-skill-waiting-times.md`):** yes, all five. Rarer skills wait longer before they can be used again, and a small plain attack is always ready (`docs/design/creatures.md` sections 4.2 and 4.3).
10. ~~**Class tie-break (with Justin):** What happens when five genes split `2-2-1` or `1-1-1-1-1` and no class has a majority?~~ **Settled (`#25`, `docs/decisions/2026-12-27-when-a-creature-is-a-wanderyn.md`):** three or more matching parts make a creature that class; with two or fewer it is a Wanderyn, which stays plain.
11. ~~**Capture difficulty (`D-19`):** What makes one wild creature harder to capture than another, now that there are no species?~~ **Settled (`#47`, `docs/decisions/2026-12-27-capture-difficulty-levels.md`):** how many of its five parts are rare. None is Easy, 1 is Normal, 2 is Hard, and 3 or more is Very hard (`docs/design/creatures.md` section 5).
12. ~~**Starter creature (`D-30`):** What exact class and five genes does every brand-new player start with?~~ **Settled (`#48`, `docs/decisions/2026-12-27-starter-creature.md`):** the player picks one of the six classes and gets one random creature of it. All five parts match, and every skill is common (`docs/design/creatures.md` section 7).

## Your tasks

Tasks are not listed here (`D-58`). They are GitHub Issues, shown as cards on the [Project board](https://github.com/orgs/ESHKALABURGE/projects/1).

- **[Jason's open tasks](https://github.com/ESHKALABURGE/ancestra/issues?q=is%3Aopen+label%3A%22owner%3A+jason%22)**
- Start with one whose "Needs first" issues are all closed.
