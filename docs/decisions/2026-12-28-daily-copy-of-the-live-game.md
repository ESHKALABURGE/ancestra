---
date: 2026-12-28
owner: Kristian
status: accepted
issues: [#382]
title: The live game is copied every day into a private repo
summary: A daily job copies the whole live game, locks the copy with a key only Kristian has, and keeps it in a private GitHub repo of Kristian's for the whole season.
---

## Decision

- Once a day a job copies the whole live game: every table, the accounts and the stored pictures.
- Each copy is locked before it is saved. Only Kristian has the key.
- The copies are kept in a private GitHub repo of Kristian's, all of them, for the whole season. None is ever put in this repo, which is public.

How to turn it on, and how to bring a copy back: `scripts/README.md`, "The daily copy of the live game".

## Why

A season lasts about three months, and Convex keeps a backup for seven days at most. A private repo costs nothing and needs no computer of ours to be on. The lock means that somebody who gets into that repo still cannot read anyone's account or activities.
