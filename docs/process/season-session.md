# Making a season's world in secret

**For the AI session that makes the world.** One session follows this page from top to bottom. A person only starts it and reads "pass" or "fail". What may be made, and why it is secret, is in [the season seed](../design/season-seed.md). This page only says how.

**Status:** every limit in [`scripts/season/limits.ts`](../../scripts/season/limits.ts) is a trial value until all four agree on it in #507. Until then this page is only used for a throwaway world.

## 1. Keeping it a secret

Nobody finds out by accident. So, from the first step to the last:

- **Say nothing about the world in the chat.** Not a name, a number, a class, a map or an idea. When someone asks how it goes, give the step you are on and "pass" or "fail".
- **Write the world only into the secret folder,** which is outside this repository. The tool refuses a folder inside it.
- **Do not print a file of the secret folder** in a terminal that a person has open, and do not send one anywhere.
- **`notes.json` in the secret folder says what to repair.** It names skills and maps, so read it yourself and never quote it.
- **Save nothing about the world in a memory, a plan, a commit, a card or a pull request.**
- **Nobody opens the history of this session.** Your own steps are in it. At the end, remind the person of that.

What the commands below print is always safe: "pass", "fail" and the names of rules. `npm run season rules` lists what each rule asks. Look at it before you start, not only when something fails.

## 2. Before you start

- Every line marked Seed in [`SEASON_1_READY.md`](../SEASON_1_READY.md) is true. For a throwaway world this does not matter.
- Two private settings are on the server, each made with `npm run boss new-key` by whoever looks after it (`D-71`). They must differ:
  - `BOSS_FILE_KEY` opens the world;
  - `PICTURE_LIST_KEY` opens only the list of rare pictures, for the picture session.
- Read these, in this order: the season seed; `content/classes/README.md`; `docs/design/creatures.md` sections 1 to 4 and 8; `docs/design/battle.md` sections 2, 3 and 7; `docs/design/world.md` sections 1 and 6; `docs/design/rare-art-recipe.md` section 3; `scripts/season/limits.ts`. Then read today's skills and maps in `content/`, as the example for the tone and the shape. Nothing of them may be used again.

## 3. The steps

**Step 1. Lay out an empty world.**

```bash
npm run season start ~/season-secret
```

Everything that stays the same is filled in: the classes, 150 empty places for skills with their level, body part and picture, the 27 maps with their main entrance, and the fixed values of the wild creatures. Fill in the rest and leave those as they are.

| File | What you write |
|---|---|
| `classes/<class>.json` | 25 skills. The words, `target`, `effects`, `exEffects`, and `strongerIf` on a few |
| `regions/<region>.json` | `tiles` and `landmarks` of nine maps, and the boss on one map of region 2. A side entrance may be left out: it is then marked by itself |
| `encounters/<list>.json` | How common each class is (`weight`), its `style`, the rare skills, and which class region 2 favours |
| `boss.json` | The boss and its helpers, as `docs/design/battle.md` section 3 says |
| `combinations.json` | The strong combinations you put in on purpose. For each one, a list of skills for each of up to three creatures: `[[["a"], ["b"], ["c"]]]` |
| `pictures.json` | For each rare skill, its id and what its picture shows |

**Step 2. The skills.** Plan all 150 before you write one: for each, only whom it hits and which effects it has. No two may be the same, and that is hard to repair later. Then write one class at a time.

- **What counts as the same:** the same target and the same kinds of effects. Speed up and speed down are two kinds. So are burn, poison and thorns, and so are empower and expose. Numbers, turns and combos do not make a difference.
- **EX changes exactly one effect.** An ordinary skill has at most two effects, in EX too. So a skill that has two already can only make one of them bigger, and Stun, Cleanse and Invisible have nothing that can grow. Two of those three together cannot have an EX version.
- **A combo needs a partner:** another skill of the same class, on another body part, that makes it true. Say it in the description with "if", "when", "while", "already" or "from hiding".
- **Words:** no digits and no long dashes. How long a story may be is in `limits.ts`. Do not write every EX line in the same way ("it is bigger, so it does more"), nor every story.
- **Keep the plan and the words in one plain file for each class,** and let a small script fill in the JSON. Later you will change words without touching the numbers that step 7 tuned.
- A sheet with the 20 ordinary pictures of a class is much quicker to look at than 20 files.
- An ordinary skill suits its picture. Open `apps/web/public/assets/skill-cards/<class>/<artAssetKey>.png` and look at it. Two ordinary skills of the same class and body part may trade pictures. Never use one of today's 30 rare pictures.
- A rare skill has something new about it, and is not only stronger. Do not change the names of its pictures: they are random on purpose.
- Begin with strengths like today's. Step 7 tunes them, but it never moves a number far from the one you wrote.

**Step 3. The pictures.** For each rare skill, write what an artist needs: what the thing is, its shape, what it is made of and what glows. The class, its colours and the body part are added by the recipe. Leave out the numbers and what the skill does.

**Step 4. The maps.** Draw each region as one piece of land of 45 by 45 tiles, and then cut it into nine. Then add the safe path, the boss and the landmarks. `docs/design/world.md` section 6 has the rules. These are easy to miss:

- **Both sides of a cut need the same open and closed tiles.** One drawing alone does not give you that: check the rows and columns 14 and 15, and 29 and 30.
- **Inside each map,** every open tile can be reached from the middle tile, in four directions. So a river or a stream of lava needs a way across on every map it cuts in two.
- **Regions join only in the middle map of the side they share.** All other outer edges are closed.
- **The safe path** never touches an edge or an entrance. In region 1 the start map has the most of it, then the four maps beside it, then the corners, and every map has some. Region 2 has only loose pieces, and far less than region 1. The locked region has none. The numbers are in `limits.ts`.
- **The boss** stands in a map of region 2, close to its middle tile but not on it: `"boss": { "tile": { "x": 7, "y": 5 }, "bossRef": "<the id in boss.json>" }`.
- **Landmarks:** how many a map has is in `limits.ts`. Each is `{ "x": 3, "y": 4, "kind": "...", "label": "..." }`. The label is a few words, without numbers. This lists the kinds, and the ground each may stand on:
  ```bash
  npm run season landmarks
  ```

Make a picture of each region, with a colour for each tile type, and look at it. A map can pass every rule and still not look like a place.

**Step 5. The wild creatures and the boss.** The boss fits the public limits in `docs/design/battle.md` section 3.5.

- A style is `hunter`, `guardian`, `disruptor` or `erratic`.
- In `rareSkillIds`, region 2 and the locked region share the rare skills of each class (`docs/design/season-seed.md` section 2 says how many each gets), and region 1 has none. The list for shallow water has the Thalune ones of the same region.
- Both lists of region 2 name the same `favouredClassId`.
- `boss.json` has the shape of `content/encounters/region-2-practice-boss.json`. A skill of the boss's own is written like any other, in `ownSkills`, with an ordinary picture of the same body part as its `artAssetKey`.

**Step 6. Check everything but the fights.** Do this after each step above too. It takes a few seconds. The parts are read in this order: skills, maps, wild creatures, boss. A part you have not written yet fails, and hides the rules about the parts after it.

```bash
npm run season read ~/season-secret
```

**Step 7. Tune.** This plays many fights and changes only the strengths, so that classes and skills come out even. It takes five to ten minutes. Keep a copy of the folder first.

```bash
npm run season tune ~/season-secret
```

Then read the new strengths as a player would. Does a healer still heal, and does poison still hurt? No rule looks for numbers that are too small to notice. If a kind of effect became too small, make it bigger again by hand for that class, make its hits a little smaller, and check. That is quicker than tuning again.

**Step 8. The combinations.** They use skills that are already there, and depend on how strong those are, so they come after the tuning. This looks for good ones and writes them in `notes.json`:

```bash
npm run season suggest ~/season-secret
```

Pick from them or make your own, and put them in `combinations.json`. Prefer two or three creatures that help each other. If you tune again later, look again.

**Step 9. Check everything.** This takes about a minute. The boss is only fought here, so expect to try a few groups.

```bash
npm run season check ~/season-secret
```

Repair what fails (section 4) and check again, until it says "pass". Then read all 150 skills once more, from start to end, and look at the maps. The check cannot tell whether a world is fun.

**Step 10. Seal it.** This checks once more, and then saves two sealed files. Neither can be read without its key.

```bash
BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season seal ~/season-secret content/season/season-1
```

A throwaway world is sealed outside the repository. Then make two keys with `npm run boss new-key`, use those, and give `<folder>/season-1` as the second name, in a folder that is not the secret one. Use the same path in step 11.

**Step 11. Let the server open it.** A failure names only the step.

```bash
SEASON_FILE=content/season/season-1.sealed.json BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" npx vitest run convex/seasonWorld.test.ts
```

**Step 12. Hand it over.** Put the sealed world in `convex/sealedWorldFile.ts`, as `convex/README.md` says. Open a pull request with the two sealed files, that change, and the word "pass". Say nothing else about the world in it.

**Step 13. Delete the secret folder,** once step 11 has passed and the pull request is merged. From then on the world can only be read with the key.

## 4. When a rule fails

Open `notes.json` in the secret folder. `toRepair` says what is wrong and where. After a check with fights, `numbers` holds how often everything won, also when it passed.

| Rule | What usually helps |
|---|---|
| `skill-twins` | Another target or another second effect. Another number does not count |
| `ex-extension` | EX changes one effect: one that grows, or one that is new |
| `classes-even`, `class-circle`, `level-strength`, `skill-strength` | Tune again. If it still fails, change what one or two skills of that class do, and tune again |
| `ex-strength` | Make the one extension of that skill smaller |
| `skills-work` | An effect that never happens usually asks for something that cannot be there. Change the effect |
| `starters` | Make the common skills of that class a little stronger, and its rare ones a little weaker |
| `boss-winnable` | First the boss's sharpness, then its skills, always inside the public limits. Which three creatures stand together changes the most: skills that reach a whole team, and a helper that keeps the others standing, make a group much harder |
| `skill-strength`, for a skill that only stuns, hides or cleanses | Tuning cannot help, because there is no number. Make its other effect smaller, or give it another one |
| `hidden-combinations` | Pick other skills, or change `byPercent` of the skill it is about |
| `strongest-team` | Look at the skills the strongest teams share, and weaken the one that carries them |
| `fights-a-day` | Trade open ground for wild growth, or the other way round |

The computer plays the same fights every time, so the same world always gets the same answer. If a rule cannot be kept at all, stop and tell the person which rule it is, and nothing more. Never change a limit yourself.

## 5. The picture session

It runs on Jasper's computer after step 10, and follows [the recipe](../design/rare-art-recipe.md). It never gets the key of the world. The rules of section 1 count for it too.

1. Open the list. It holds the name, class, body part and description of each rare skill, and the names its files must have.
   ```bash
   PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season open-pictures content/season/season-1-pictures.sealed.json ~/pictures-secret
   ```
2. Make the 72 files by the recipe. Each is called `<name>.png`, after the name in the list.
3. Check them. It says "pass", or "fail" and which check of the recipe failed.
   ```bash
   PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season check-pictures content/season/season-1-pictures.sealed.json ~/pictures-secret
   ```
4. Upload each file to the private storage as `convex/README.md` says, run `npx convex run pictures:check`, and delete the folder.

## 6. Changing something later

If something in the sealed world has to change after the season has opened, an AI opens the sealed files into a new secret folder, with the same two keys. It changes only that, and starts again at step 6. It says that something changed, and not what.

```bash
npm run season open content/season/season-1 ~/season-secret
```
