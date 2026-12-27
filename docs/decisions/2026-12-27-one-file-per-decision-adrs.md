---
date: 2026-12-27
owner: Jasper (proposed for all four)
status: accepted
issues: [#188]
replaces: D-57 (manual DECISIONS.md appending only)
title: Record every new decision as its own file under docs/decisions/ and auto-build DECISIONS.md
summary: Every new decision is added as a separate dated file (docs/decisions/YYYY-MM-DD-short-topic.md) instead of hand-editing DECISIONS.md. Historical rows D-01 to D-83 remain frozen, and GitHub Actions automatically refreshes the DECISIONS.md index on merge into develop.
---

## Decision

Starting after `D-83`, **nobody (human or AI) edits `DECISIONS.md` by hand in pull requests**. Instead:

1. Every new settled decision is added as its own small file under `docs/decisions/YYYY-MM-DD-<short-topic>.md` (following `docs/decisions/TEMPLATE.md`).
2. Historical rows `D-01` through `D-83` at the top of `DECISIONS.md` stay permanently frozen and untouched.
3. On every merge into `develop` that touches `docs/decisions/**`, `.github/workflows/sync-decisions-index.yml` runs `node scripts/build-decisions-index.mjs` to deterministically regenerate the index table at the bottom of `DECISIONS.md` so all four AIs continue reading one master overview at session start.
4. `docs/decisions/` is protected by the Metal Detector (`scripts/merge-policy.json` + `scripts/pr-metal-detector.mjs`): files must follow the valid dated schema, historical decision files cannot be deleted, and any PR touching `docs/decisions/` always requires Team Pitch review (`RED_LANE` + `needs-pitch`).

*(Any already-open legacy PRs from before this change that append a `D-XX` row above the auto-generated marker remain compatible during transition.)*

## Why

Having four separate AIs append manually numbered `D-XX` rows to the bottom line of a single `DECISIONS.md` file causes constant merge conflicts and manual renumbering whenever parallel PRs are open. One-file-per-decision ADRs (the standard pattern used across large engineering organizations) let all four teammates open and merge decision PRs in any order with zero conflicts while keeping a single readable index in `DECISIONS.md`.
