---
date: 2026-12-28
owner: Justin
status: proposed
issues: [#507]
title: The live game is updated in batches, each with a version and patch notes
summary: Pull requests keep merging into develop one by one, which updates the test site. Main gets them in batches, and each batch has a version, a line in the changelog and patch notes in the game. The game today is 1.0 and the first batch is 1.1.
---

## Decision

1. **`develop` moves all the time, `main` in batches.** A pull request merges into `develop` when it works. The live game changes only with a release.
2. **Every release has a version and notes.** The live game of 28 December 2026 is 1.0. The first batch is 1.1. An urgent fix gets a small version of its own, such as 1.1.1.
3. **Every pull request a player notices brings one note**, as a file of its own, so that two never clash. A command gathers them into the release and writes `CHANGELOG.md`.
4. **The game shows them as "What's new".** It opens by itself once after an update, never during a fight or a match, and not for somebody who has just made their player. It can be opened again from the profile. Which news was seen is remembered in the browser only.
5. **The test site also shows what is coming**, so that the four can read it while they test.

The steps are in `CONTRIBUTING.md`.

## Why

Small merges keep the work together, but players should not find a different game every day without a word. A batch can be tested as a whole and explained once. The cost is that a finished change waits for the next release.
