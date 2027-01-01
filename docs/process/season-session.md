# Making a season's world in secret

**For the AI session that makes the world.** One session follows this page from top to bottom. A person only starts it and reads "pass" or "fail". What may be made, and why it is secret, is in [the season seed](../design/season-seed.md). This page only says how.

**Status:** Justin decided alone, on 1 January 2027, to make the world of Season 1 with the limits that are in [`scripts/season/limits.ts`](../../scripts/season/limits.ts) now. The other three have not answered on them yet (#507, and item 9 of the meeting agenda). If a rule changes after that, the world is made again.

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

- Every line marked Seed in [`SEASON_1_READY.md`](../SEASON_1_READY.md) is true, or the status above says that somebody went ahead without it. For a throwaway world this does not matter.
- Two private settings are on the server, each made with `npm run boss new-key` by whoever looks after it (`D-71`). They must differ:
  - `BOSS_FILE_KEY` opens the world;
  - `PICTURE_LIST_KEY` opens only the list of pictures, for the picture session.
- Read these, in this order: the season seed; `content/classes/README.md`; `docs/design/creatures.md` sections 1 to 4 and 8; `docs/design/battle.md` sections 2, 3 and 7; `docs/design/world.md` sections 1 and 6; the decisions of 1 January 2027 in `docs/decisions/`; `scripts/season/limits.ts`. Then read today's skills and maps in `content/`, as the example for the tone and the shape. Nothing of them may be used again.

## 3. The steps

**Step 1. Lay out an empty world.**

```bash
npm run season start ~/season-secret
```

Everything that stays the same is filled in: the classes, 96 empty places for skills with their level, body part and pictures, the four ultra ones, the 27 maps with their main entrance, and the fixed values of the wild creatures. Leave those as they are.

The rest you write as plain text in a folder `plan` inside the secret folder, and this puts it into the files. A file you have not written yet is skipped, so do it after every step:

```bash
npm run season fill ~/season-secret
```

Change the plan and not the files, because the next `fill` writes them again. Only the costs and strengths of the six classes stay as they are in the files, so words can change after the tuning: change those numbers in `classes/<class>.json`. A skill that now does something else gets its numbers from the plan, and `npm run season fill ~/season-secret numbers` takes all of them from there. In every file the parts of a line are divided by `|`, and a line that starts with `# ` is a note.

| File in `plan/` | Its lines |
|---|---|
| `<class>.txt`, `ultras.txt` | One skill: `crown 1 \| name \| 3 oneEnemy \| effects \| EX \| combo \| description \| EX description \| story \| picture`. The first part is the body part and the level, the third the cost and the target. `ultras.txt` also has `theme \| <one sentence>` |
| `<region>.txt` | 45 rows of 45 tiles, then `<kind> \| 31,7 \| <label>` for each landmark, and `boss \| 7,20`. Places are counted over the whole region, from 0 |
| `boss.txt`, `awakened-boss.txt` | `name`, `tile line`, `class`, `style`, `sharpness` and `mana`, each as `name \| <value>`; `picture` for the first boss; its four skills, with the body part they look like in place of the level (`crown cliff-horns`); and two helpers: `helper \| guardian \| <its four skills by name, divided by \|>` |
| `wild.txt` | For each region: `region-1 \| 0,0 \| emberoth gravorn` for who lives on a map, `region-1 \| emberoth \| 2 hunter` for how common a class is and its style, `region-2 \| rare \| <twelve names, divided by commas>` and `region-2 \| favours \| emberoth` |

- **Effects** are divided by commas: `strike 30`, `sweep 20`, `flurry 12x3`, `heal 25`, `mana 1`, `stun`, `cleanse`, `invisible`, `provoke /2`, and with a strength over so many rounds `shield 20/2`, `recovery`, `burn`, `poison`, `thorns`, `speedUp`, `speedDown`, `empower` and `expose`.
- **EX** says what changes: `burn` makes its burn a little bigger, `longer shield` gives its shield a round more, and `expose 15/2` adds that.
- **A combo** is who, what it has, what gets stronger, and by how many percent: `target burn hit 40`. Leave it empty when there is none.
- Which skill is at home on which map of its class is drawn by `fill`. Only `combinations.json` is written by hand.

This is what the files hold in the end:

| File | What you write |
|---|---|
| `classes/<class>.json` | 16 skills: two common, one uncommon and one rare for each of the four parts. The words, `cost`, `target`, `effects`, `exEffects`, and `strongerIf` on a few |
| `ultras.json` | The four ultra skills, one for each part. They are of no class, and only the awakened boss gives them. `theme` needs one sentence too |
| `regions/<region>.json` | `tiles` and `landmarks` of nine maps, the boss on one map of region 2, and its awakened version on one map of the locked region. A side entrance may be left out: it is then marked by itself |
| `encounters/<list>.json` | How common each class is (`weight`), its `style`, the rare skills, who lives on each map (`homes`), and which class region 2 favours |
| `boss.json`, `awakened-boss.json` | The boss and its helpers, and its awakened version with other helpers, as `docs/design/battle.md` section 3 says |
| `combinations.json` | The strong combinations you put in on purpose. For each one, a list of skills for each of up to three creatures: `[[["a"], ["b"], ["c"]]]` |
| `pictures.json` | What each secret picture shows, by id: for the 96 skills, the four ultra ones, the eight of the two bosses, and the first boss itself |

**Step 2. The skills.** Plan all 100 before you write one: for each, only whom it hits and which effects it has. No two may be the same, and that is hard to repair later. Then write one class at a time. Give every skill its cost and strength with the points in `content/classes/README.md`: the closer they are now, the less there is to tune.

- **What counts as the same:** the same target and the same kinds of effects. Speed up and speed down are two kinds. So are burn, poison and thorns, and so are empower and expose. Numbers, turns and combos do not make a difference.
- **EX is the same skill with something more.** It keeps its name, cost, target and every effect, and nothing gets weaker. An ordinary skill has at most two effects, in EX too.
  - *Common:* only bigger numbers, at most 15 in 100 more. A very small number may grow by 1. So a common skill needs a number that can grow: one that only stuns, hides, cleanses or gives mana has no EX version.
  - *Uncommon:* its numbers may grow by the same, and it gets exactly one small extra: one more round, 1 or 2 mana, one Cleanse, or a small percent (at most 15 in 100, for at most two rounds). If it has two effects already, only the extra round is left, so one of the two has to last. Burn, poison, thorns and healing over time share their strength over their rounds, so for them a longer effect is hardly better. Give the round to a shield, a slow or an Expose, or write a skill with one effect.
  - *Rare and ultra:* an effect it did not have. It works together with another skill of its class, and no two rare skills of one class get the same one.
  - The EX description names the extra.
- **Every class has an answer to a boss.** At least two of its uncommon skills provoke, stun, cleanse, shield or hide, in at least two kinds. Plan this together with what the two bosses do: three classes can answer each thing they do.
- **A combo needs a partner:** another skill of the same class, on another body part, that makes it true. Say it in the description with "if", "when", "while", "already" or "from hiding".
- **A hit on one enemy is always stronger than the plain attack,** which is free and has a strength of 10 (`docs/design/creatures.md` section 4.3).
- **Words:** no digits and no long dashes. A very plain description ("Shields you.") is often one of today's already, so say how it does it. How long a story may be is in `limits.ts`. Do not write every EX line in the same way ("it is bigger, so it does more"), nor every story.
- **The picture follows the skill.** Every skill gets a new card, so never fit a skill to a card of today.
- **A common or uncommon skill keeps one of today's body parts,** and that is what a creature wears. So the skill has to make sense for it: open `apps/web/public/assets/creatures/<class>/<part>/<artAssetKey>.png` and look. Two ordinary skills of the same class and place may trade. A sheet with the 12 of a class is quicker to look at than 12 files.
- A rare skill has something new about it, and is not only stronger. Do not change the names of the pictures: they are random on purpose.
- An ultra skill is worth the hardest fight of the season. No page says how strong it may be, and only its number is in `notes.json` (`ultra <part>`). That is how often a team wins with it against the same team with a rare skill in its place, so below 50 nobody would want it. Its cost moves that number the most.
- Begin with strengths like today's. Step 7 tunes them, but it never moves a number far from the one you wrote.

**Step 3. The pictures.** For each skill, write what an artist needs: what happens in the picture, where it is, and the one thing that no other card has. For a rare or ultra one also the body part: its shape, what it is made of and what glows. The list adds the name, the class, the body part, the story and what the skill does by itself. Leave out the numbers.

Describe the boss as one whole creature. Both fights show the same picture.

**Step 4. The maps.** Draw each region as one piece of land of 45 by 45 tiles, and then cut it into nine. Then add the safe path, the boss and the landmarks. `docs/design/world.md` section 6 has the rules. These are easy to miss:

- **Give every map one idea of its own** before you draw: a lagoon inside a hook of sand, ledges with the way up at the other end, a lake with an island in it. Give the region one thing that runs through it, like a river. A script that draws round shapes, lines and rings with slightly rough edges, and adds wild growth beside trees, water and lava, is quicker and looks better than typing rows.
- **Both sides of a cut need the same open and closed tiles.** One drawing alone does not give you that: check the rows and columns 14 and 15, and 29 and 30. Let the script close the open side, and then look for two neighbours with no way left between them.
- **Inside each map,** every open tile can be reached from the middle tile, in four directions. So a river or a stream of lava needs a way across on every map it cuts in two, and so does a wall. Close small pockets that nobody can reach.
- **Regions join only in the middle map of the side they share.** All other outer edges are closed.
- **The safe path** never lies on the edge of a map, and so not on a side entrance. It may run over the middle tile, and in the start map it begins there. In region 1 the start map has the most of it, then the four maps beside it, then the corners, and every map has some. Region 2 has only loose pieces, and far less than region 1. The locked region has none. The numbers are in `limits.ts`.
- **The boss** stands in a map of region 2, close to its middle tile but not on it: `"boss": { "tile": { "x": 7, "y": 5 }, "bossRef": "<the id in boss.json>" }`. The awakened one stands on a map of the locked region in the same way, with the id in `awakened-boss.json`.
- **Landmarks:** how many a map has is in `limits.ts`. Each is `{ "x": 3, "y": 4, "kind": "...", "label": "..." }`. The label is a few words, without numbers. One on rock, trees, deep water or lava looks best right beside an open tile, so a player can walk up to it: a lantern by the road, a dock on the shore. Put them at least three tiles apart, and not two of a kind on one map. This lists the kinds, and the ground each may stand on:
  ```bash
  npm run season landmarks
  ```

Then look at all of it. This draws your maps with the game's own pictures into `maps.html` in the secret folder, and the practice maps into `maps-today.html` to compare with. A pink square is a boss:

```bash
npm run season look ~/season-secret
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1440,4420 --screenshot="$HOME/season-secret/maps.png" "file://$HOME/season-secret/maps.html"
```

Cut the picture into its three regions before you look, or it is too small. A map can pass every rule and still not look like a place. Ask of each: can I tell which one it is, is there something to walk to, and is there a choice of ways? Count on three or four rounds of drawing and looking.

**Step 5. The wild creatures and the bosses.** Both bosses fit the public limits in `docs/design/battle.md` section 3.5.

- A style is `hunter`, `guardian`, `disruptor` or `erratic`.
- In `rareSkillIds`, region 2 and the locked region have 12 rare skills each, and region 1 has none. They open in the order of the list: the first six open first, then the next six. **Each six has one skill of every class.** The six that open first in a region are about equally strong. The list for shallow water has the Thalune ones of the same region, in the same order.
- In `homes`, each map is home to two classes. Give each uncommon and each rare skill one map of its region, and in region 1 each common one. Shallow water follows from the land, so leave `homes` out there.
- Both lists of region 2 name the same `favouredClassId`.
- `boss.json` has the shape of `content/encounters/region-2-practice-boss.json`, and `awakened-boss.json` that of `locked-region-practice-boss.json`. The skills of a boss's own are written like any other, in `ownSkills`, with an ordinary body part of the same place as their `artAssetKey`, and a secret card. Each of the two has four. They count as ordinary skills, so each has at most two effects, and no number on one is bigger than the biggest of a player's skill for that effect.
- **Make it strong by what it does, not by its numbers.** Its skills work together, a team can see the big move coming, and there is more than one right answer.
- **The helpers.** The two of the first boss are of two different classes. Each has exactly one rare skill, of the second six of region 2, and not one of the two strongest of those. The awakened boss's two may have one or two rare skills of the locked region.
- **The awakened boss** is the same boss, harder, with the same picture, and with its own skills. Its name holds the name of the first.
- **The name.** It must hold up next to a boss from Final Fantasy XIV, Old School RuneScape or Summoners War: a proper name, or a title with weight. Never a description of what it does, a pun, or anything cute. Write ten, throw out the weak ones and keep the best. Nobody is told the list. The `tileLine` is one line about the place, and gives nothing away.

**Step 6. Check everything but the fights.** Do this after each step above too. It takes a few seconds. The parts are read in this order: skills, maps, wild creatures, boss. A part you have not written yet fails, and hides the rules about the parts after it.

```bash
npm run season read ~/season-secret
```

**Step 7. Even out the skills.** First play the fights that are not against a boss. It takes about half a minute, so do it after every change:

```bash
npm run season skills ~/season-secret
```

`numbers` in `notes.json` then holds how often a team with each skill won (`skill <id>`), and with and without its EX (`ex true <id>`, `ex false <id>`). Repair the worst ones by hand, in this order:

1. **The cost.** One mana more or less does more than a third on the strength. Also look at 5: a skill that costs 5 can be used on the first turn, and one that costs 6 cannot.
2. **What it does.** A skill that stays weak whatever its numbers are needs another effect. One that only stuns should be cheap.
3. **Its strength.**

When most are close, let the computer do the rest. It changes only the strengths, and takes a few minutes, or up to half an hour when much is wrong. Keep a copy of the folder first. The best world so far is saved after every round, so you may stop it.

```bash
npm run season tune ~/season-secret
```

Then read the new strengths as a player would. Does a healer still heal, and does poison still hurt? Is a shield on one creature not half of its Health? No rule looks for that. Tuning again counts from the numbers you wrote, which it keeps in `tuning.json`, so it never drifts. If a number ran far away from what you wrote, give the skill another cost, write a sensible number again, and play the fights once more. That is quicker than tuning again.

Now choose which rare skills open first. In each region the first six are at most a few wins apart, and the two best ones of the second six of region 2 may not be on a helper, so leave some room there.

**Step 8. The combinations.** They use skills that are already there, and depend on how strong those are, so they come after the tuning. This looks for good ones and writes them in `notes.json`:

```bash
npm run season suggest ~/season-secret
```

Pick from them or make your own, and put them in `combinations.json`. Prefer two or three creatures that help each other. If you tune again later, look again.

**Step 9. The bosses, and then everything.** While you change a boss, play only the two bosses. That takes about a minute, and plays fewer fights than the full check, so aim for the middle of the limit:

```bash
npm run season bosses ~/season-secret
```

`numbers` also says how often a team with each class won (`boss 0 good with <class>`), and how often the boss used each of its own skills in a hundred fights (`boss 0 good uses <id>`). No class should win far more or less than the others. The awakened boss also meets a middle team (`boss 1 middle`), with one rare part on each creature and half of everything EX. How often it has to win at least is in `limits.ts`: a player who has just reached its level should win now and then. The big move should come about once a fight, and a skill that the boss hardly ever uses should do something else. Then check everything. This takes five to ten minutes, most of it for the two bosses. With `SEASON_CORES=3` in front, any of these commands uses at most three cores, and takes longer.

```bash
npm run season check ~/season-secret
```

Repair what fails (section 4) and check again, until it says "pass". If you change the strengths after that, try the bosses again too.

**Then a second pass over the words.** The check cannot tell whether a world is fun, and the first words an AI writes tend to follow one pattern. Words change nothing in the fights, so the numbers stay. Do this:

1. Read all 108 skills from start to end, as a player would, and look at the maps.
2. Write down which sentence shapes come back most, for the EX lines and for the stories, and count them.
3. Take one class at a time. Rewrite only the lines that follow a pattern, and keep the ones you like. Give a class several shapes: a small scene, a question, a piece of advice, one plain short sentence. An EX line still has to say what it adds.
4. Count again over all six classes. One pattern is easily replaced by another. No shape should have more than about a third of the lines.
5. Run `npm run season read` for the rules about words.

**Step 10. Seal it.** This checks once more, and then saves two sealed files. Neither can be read without its key.

```bash
BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season seal ~/season-secret content/season/season-1
```

When the keys of the live server cannot be read on this computer, make two new ones with `npm run -s boss new-key` and save them in a folder of their own outside this repository, readable by its owner only. Whoever looks after the server gets them privately and puts them on it before the release.

A throwaway world is sealed outside the repository. Then make two keys with `npm run boss new-key`, use those, and give `<folder>/season-1` as the second name, in a folder that is not the secret one. Use the same path in step 11.

**Step 11. Let the server open it, and play it once from start to end.** The second of these two tests signs up four players who walk, fight, catch and breed, lose to the boss and beat it on another day, beat the awakened boss, use its echo, and play a match and a tournament. It also opens every picture a screen asks for. A failure names only the step.

```bash
SEASON_FILE=content/season/season-1.sealed.json BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" npx vitest run --reporter=default convex/seasonWorld.test.ts convex/seasonPlaythrough.test.ts
```

**Step 12. Hand it over.** Put the sealed world in `convex/sealedWorldFile.ts`, as `convex/README.md` says. Open a pull request with the two sealed files, that change, and the word "pass". Say nothing else about the world in it.

**Step 13. Delete the secret folder,** once step 11 has passed and the pull request is merged. From then on the world can only be read with the key.

## 4. When a rule fails

Open `notes.json` in the secret folder. `toRepair` says what is wrong and where. After a check with fights, `numbers` holds how often everything won, also when it passed. They stay there until the next fights, so after a change they may be old.

| Rule | What usually helps |
|---|---|
| `skill-twins` | Another target or another second effect. Another number does not count |
| `ex-common`, `ex-uncommon`, `ex-rare` | Step 2 says what the EX of each level may add |
| `class-answers` | Give an uncommon skill of that class another effect, or give the boss another trick |
| `homes`, `rare-places` | Every rare skill is on one map of its region, and every six of a list have all six classes |
| `classes-even`, `class-circle`, `level-strength`, `skill-strength` | Tune again. If it still fails, change what one or two skills of that class do, and tune again |
| `ex-strength` | Make what EX adds to that skill smaller, or bigger. Mana and a round more on a shield for the whole team are worth a lot. Provoke on a creature that heals or shields itself is worth too much |
| `first-rares` | Trade a rare skill that is too strong or too weak with the other one of its class in that region |
| `helper-rares` | Give the helper another rare skill of that step |
| `skills-work` | An effect that never happens usually asks for something that cannot be there. Change the effect |
| `starters` | Make the common skills of that class a little stronger, and its rare ones a little weaker |
| `file-boss`, after tuning | A boss's own skill may never have a bigger number than any skill of a player, and tuning can make those smaller. Make the boss's number smaller too |
| `boss-winnable`, `awakened-winnable` | Play only the bosses (step 9). If only the middle team wins too seldom, the boss leans on something that only EX or a second rare part answers: make that one skill weaker, and look at the late team again. First the boss's sharpness, then the strength of its own skills, always inside the public limits. Two points on a hit that reaches the whole team move the result by about ten wins. Which three creatures stand together changes the most: skills that reach a whole team, and a helper that keeps the others standing, make a group much harder |
| `skill-strength`, for a skill that only stuns, hides or cleanses | Tuning cannot help, because there is no number. Make its other effect smaller, or give it another one |
| `hidden-combinations` | Pick other skills, or change `byPercent` of the skill it is about |
| `strongest-team` | Look at the skills the strongest teams share, and weaken the one that carries them |
| `fights-a-day` | Trade open ground for wild growth, or the other way round |

The computer plays the same fights every time, so the same world always gets the same answer. If a rule cannot be kept at all, stop and tell the person which rule it is, and nothing more. Never change a limit yourself.

## 5. The picture session

It runs on Jasper's computer after step 10. It never gets the key of the world. The rules of section 1 count for it too. This is what it gets and what has to come back. How the pictures are made is up to that session.

| Pictures | How many | Size |
|---|---|---|
| Cards: 48 common, 24 uncommon, 24 rare, 4 ultra, and 8 for the skills that only the boss has | 108 | 560 by 420, or larger in the same shape |
| Body parts of the 24 rare and the 4 ultra skills. Arms also come as a left and a right hand | 28, in 42 files | 256 by 256 |
| The boss as one whole creature, on a see-through background | 1 | 512 by 512, or 1024 by 1024 |

1. Open the list. It has 137 entries in the order in which to make them, with the cards of the common skills first. Each says what to make (`what`), what it shows (`description`), the names of its files (`files`), and for a skill its name, class, level, body part and story, and what it does.
   ```bash
   PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season open-pictures content/season/season-1-pictures.sealed.json ~/pictures-secret
   ```
2. Make the 151 files. Each is called `<name>.png`, after the name in the list.
3. Check them. It says "pass", or "fail" and which check failed.
   ```bash
   PICTURE_LIST_KEY="$(npx convex env get PICTURE_LIST_KEY)" npm run season check-pictures content/season/season-1-pictures.sealed.json ~/pictures-secret
   ```
4. Upload each file to the private storage as `convex/README.md` says, run `npx convex run pictures:check`, and delete the folder.

## 6. Changing something later

If something in the sealed world has to change after the season has opened, an AI opens the sealed files into a new secret folder, with the same two keys. It changes only that, and starts again at step 6. It says that something changed, and not what.

```bash
npm run season open content/season/season-1 ~/season-secret
```
