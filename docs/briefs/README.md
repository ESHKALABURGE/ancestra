# Owner briefs (`docs/briefs/`)

One brief per person. Under **`D-57` (One fact, one home)**, each brief is the **single source of truth** for that owner's folders and open questions — never duplicate them into `ROADMAP.md`, `docs/V1_PLAN.md`, or a separate questions file.

If you are an AI starting work with one of the four owners, read `CLAUDE.md`, `DECISIONS.md`, `docs/V1_PLAN.md`, `docs/MEETING_AGENDA.md`, and this person's brief. Then lead: interview them using the open questions in their brief, one question at a time, each with two or three options and your recommendation. Do not hand them the list and wait.

Each brief has six parts:
1. **Your folders**: exact repo paths owned by this person (zero collisions across the team).
2. **Copy-paste prompt to start your AI**: one sentence the owner can paste on Turn 1.
3. **Finished looks like**: what must exist in this area for V1.
4. **Already decided**: settled decisions from `DECISIONS.md` (do not reopen without putting a proposal in `docs/MEETING_AGENDA.md`).
5. **Ask them**: open questions only this owner can answer, most important first.
6. **Your tasks**: a link to this owner's open issues. Tasks themselves live in GitHub Issues and on the Project board (`D-58`), never in the brief.

When a question in a brief is answered:
- Record the decision in `DECISIONS.md` and write the detailed note under `docs/design/`.
- Update **this brief** in the same PR (mark the question settled), then close the issue.
- If a question affects **all four** people (scope, rules, milestones, or reopening a group decision), put it in **[docs/MEETING_AGENDA.md](../MEETING_AGENDA.md)** instead.
