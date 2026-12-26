# Brief: Jason, creatures and skills

> **Single Source of Truth (`D-57`)** for Jason's folders, open questions, and tasks.
>
> *Note for Jason's AI: Jason is new to working with AI. Go slowly, explain every step in plain everyday English (no technical jargon), and show him how to read a pull request. His work is pure game design notes and data files — nothing he edits can break the engine.*

## Your folders
- `content/classes/` (one clean data file per creature class with its skills and EX versions)
- Creature design notes under `docs/design/` (e.g., `docs/design/creatures.md`)

## Copy-paste prompt to start your AI
> `I am Jason, and I am new to working with AI — please explain everything simply with no technical jargon. Pull latest develop, read CLAUDE.md, DECISIONS.md, docs/V1_PLAN.md, docs/MEETING_AGENDA.md, and docs/briefs/jason.md. Walk me through my first step one question at a time.`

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
1. **Classes & themes:** How many classes (5 to 7), and what is each class's theme and vibe?
2. **Creature stats:** What stats does every creature have, besides Speed?
3. **Class bonuses:** What stat bonus does each class give, and does Purity (`5/5`, `4/5`, `3/5`) scale that bonus?
4. **Individual creature stats:** Where do one creature's own stats come from? (If only from class, every creature of a class is identical. One simple option: each of the 5 genes adds a bit of its own class's stats.)
5. **The five fixed body slots + unified "Mr. Potato Head" body layout (P1 — align with Jasper before art starts):** What are the five body slots called? And confirm with Jasper that all classes share **one common body layout** (same spots for all 5 parts—classes look unique through colors, textures, markings and vibe) so every body part fits cleanly onto every cross-bred creature without multiplying artwork 5–7x.
6. **Skills per class (P3 scope check):** How many skills does each class have in each slot? *(Tip: 5 classes x 5 slots x 2 skills per slot = **50 base skills + 50 EX** already creates **100,000 different creature combinations** — worth deciding whether ~50 feels crisper for V1 launch than 100+.)*
7. **10–12 reusable skill "LEGO blocks" (P1 — align with Justin):** What can a skill do? Start by agreeing with Justin on a short list of ~10–12 core battle effects (damage, multi-hit, heal, shield, poison/burn, stun, speed boost/pushback, stat up/down, cleanse, cooldowns) and build skills by combining them. If a cool skill needs something new, open a `systems` issue for Justin (`D-49`).
8. **EX upgrades (`D-25`):** How much stronger is an EX skill than the normal one? One general rule for all skills, or custom per skill?
9. **Using skills in battle:** Can a creature use all five of its skills in battle, and is there any limit such as a cooldown?
10. **Class tie-break (with Justin):** What happens when five genes split `2-2-1` or `1-1-1-1-1` and no class has a majority? (E.g., a balanced "Hybrid" class, or one main body slot like Head/Core breaks the tie?)
11. **Capture difficulty (`D-19`):** What makes one wild creature harder to capture than another, now that there are no species? (E.g., rarity tier of its genes, purity, or region depth?)
12. **Starter creature (`D-30`):** What exact class and five genes does every brand-new player start with?

## First tasks
**Right Now — P1 (Pure Game Design — Zero Code Needed!):**
- [ ] Answer Questions 1–5 (small foundational choices that everything else builds on) and save `docs/design/creatures.md`.
- [ ] Align with **Jasper** on the shared 5-slot "Mr. Potato Head" body layout (Question 5) and with **Justin** on the 10–12 Skill "LEGO blocks" (Question 7) + class tie-break (Question 10).

**Next — P1 (One Class at a Time):**
- [ ] Design **Class #1 completely** as the pattern: every skill and its EX version in `content/classes/`, and open one small pull request to check the format.
- [ ] Answer Questions 11–12 (capture difficulty rule + starter creature).
- [ ] Fill in the remaining classes one at a time — one small pull request per class!
