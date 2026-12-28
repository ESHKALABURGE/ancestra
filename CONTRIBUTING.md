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
7. When the integrated work is ready for release (after testing `develop` and aligning as a team), make a release (below) and open a pull request from `develop` into `main` for review. **Never delete the `develop` branch after merging `develop` into `main`** — only delete short-lived `feature/*` or `fix/*` branches.

## Patch notes

**Every pull request a player notices adds one note:** a small file of its own, `content/patch-notes/next/<short-name>.json`. A change nobody sees in the game needs none.

```json
{
  "kind": "new",
  "title": "Photo proof",
  "text": "Add a photo to what you log, and the others see it in the Feed.",
  "picture": "skill/running",
  "pullRequest": 512
}
```

- `kind` is `new`, `better`, `balance` or `fixed`. `title` is a few words and `text` is one line, in the words of a player.
- `picture` may be left out. It is art that is already in the game: a file of the website, such as `/assets/ui/hero-shrine.png`, or the painting of a real-life skill, such as `skill/running`.
- `pullRequest` may be left out. Never name a rare skill or show its card, and name no real person: the repo and the notes are public.
- `npm run validate:content` checks it. The test site shows it at once, under "Coming in the next version". The live site shows it after the release.

## Making a release

Pull requests go into `develop` one by one, which updates the test site. `main` gets them in batches, which updates the live game. Each batch has a version.

1. Look first. This changes nothing: `npm run release -- 1.1 "A title of a few words" --dry-run`
2. On a new branch from `develop`, run it without `--dry-run`. It moves the waiting notes into `content/patch-notes/1.1.json` and writes `CHANGELOG.md`, which is never edited by hand. It never pushes, tags or merges.
3. Open a pull request with that into `develop`. After it is merged, open the one from `develop` into `main`, with the text the command printed.

To correct a released note, change its version file and run `npm run release -- changelog`.

**An urgent fix** does not wait for the next batch: it gets a small version of its own, such as `1.1.1`, in the same way. `main` only takes `develop`, so everything on `develop` goes live with it. Test all of it first.

## Working in parallel

Agree on shared interfaces before implementing dependent features. Split work into small tasks with clear owners. Flag overlapping files early and keep pull requests small.

This document describes the team's intended workflow. It does not enforce GitHub permissions or merge rules.
