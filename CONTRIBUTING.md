# Contributing

## Branches

- `main` holds stable releases.
- `develop` is the shared integration branch.
- Create `feature/<task-name>` or `fix/<task-name>` from `develop` for each task.

## Review workflow

1. Pick a task that is assigned to you on the Project board and move its card to In motion. To take someone else's, agree it with them first, then change its owner label and who is assigned.
2. Create your task branch from the latest `develop`.
3. Keep changes focused and include tests where applicable.
4. Open a pull request into `develop`. Describe the change, checks and dependencies.
5. Ask Kristian or Jasper to review the pull request.
6. After review and testing, merge the task into `develop` and close the issue.
7. When the integrated work is ready for release (after testing `develop` and aligning as a team), open a pull request from `develop` into `main` for review. **Never delete the `develop` branch after merging `develop` into `main`** — only delete short-lived `feature/*` or `fix/*` branches.

## Working in parallel

Agree on shared interfaces before implementing dependent features. Split work into small tasks with clear owners. Flag overlapping files early and keep pull requests small.

This document describes the team's intended workflow. It does not enforce GitHub permissions or merge rules.
