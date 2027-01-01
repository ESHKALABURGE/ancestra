# Convex Backend (`convex/`)

**Owner:** Kristian (`@kristiankintanar`)

Authoritative server code powered by **Convex Free** (`D-53`):
- Database schema & player saves
- Sign-in / authentication (Convex Auth)
- Server-only game mutations importing `packages/game-rules/` (XP, energy, battles, capture rolls, breeding, wagers)
- Automatic real-time updates across players
- Scheduled server timers (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and each player's own daily reset (`D-78`).

## The invite code

Nobody can make a player without the invite code (`convex/invites.ts`). It is one shared code in the server's private settings, never in this repo, which is public. While the setting is missing, or shorter than 12 characters, nobody new can join. Players who are already in are not affected.

- **On the live server:** make a code, look it up, and send it privately to the people you invite.
  ```bash
  npx convex env set INVITE_CODE "$(openssl rand -hex 8)" --prod
  ```
  ```bash
  npx convex env get INVITE_CODE --prod
  ```
- **Once everyone is in,** close the door:
  ```bash
  npx convex env remove INVITE_CODE --prod
  ```
- **On a test server or your own laptop,** let everyone in without a code. Each of them needs this once:
  ```bash
  npx convex env set INVITE_CODE everyone
  ```

## The sealed world

The same code runs two worlds (`docs/design/season-seed.md` section 4). The **practice world** is the open files in `content/`. A **sealed world** is one sealed file with everything a season keeps secret: the classes with their skills, the maps with their landmarks, the wild creatures and the boss. It uses the same key as the sealed bosses.

| Private setting | What it does |
|---|---|
| `SEALED_WORLD` | `on` runs the sealed world. `off`, or nothing, runs the practice world. Anything else stops the server, so a typing mistake never starts the wrong world |
| `BOSS_FILE_KEY` | Opens every sealed file. Picture links are made with it too |
| `SITE_ADDRESS` | The address of the site, such as `https://example.com`. The practice world reads the pictures of its body parts there, and needs `BOSS_FILE_KEY` as well: without both, an undiscovered part is drawn as an ordinary part of its class. A sealed world takes the stand-ins for missing pictures from there |

For a real season, one secret AI session makes the world, checks it and seals it with `npm run season` ([docs/process/season-session.md](../docs/process/season-session.md)). It takes the place of steps 1 and 2 below, which seal a world made in another way.

1. **Write the readable file** outside this folder: `{ "classes": [], "ultras": {}, "regions": [], "encounterTables": [], "bosses": [] }`. Each list holds what the practice world has in a file of its own. Every boss has the `bossRef` of its map as its `id`. Two things are new on a skill (`packages/contracts/src/creatures.ts`):
   - every skill has `rarePictures`, with a name for its secret card: `card`. The names say nothing about the skill, such as `p017`;
   - a rare or ultra skill also has names for its body part there: `part`, and for arms `left` and `right`;
   - an ordinary skill, and a skill of a boss's own, has `artAssetKey` instead, the practice body part it uses. It may not be the skill's own id.

   A boss may have a secret picture of its own, under the name in its `picture`.
2. **Seal it** with the key of the server it is for ("Sealed boss files", below). For the live one, write `BOSS_FILE_KEY --prod` inside the brackets here, and add `--prod` to every command in steps 4 and 5. The tool checks the file first. If something is wrong it says only which part, such as "regions".
   ```bash
   BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" npm run boss seal-world ~/season.json content/season/season-1.sealed.json
   ```
3. **Delete the readable file**, and put the sealed one in `convex/sealedWorldFile.ts`.
4. **Upload the secret pictures** to the private file storage of that deployment. For each one, ask for an address, send the picture to it, and keep it under its name. The daily backup has to include stored files. `pictures:check` says how many are still missing. Until a picture is there, players see a stand-in, so the world can be opened before the last one is ready, and a picture can be added at any time.
   ```bash
   npx convex run pictures:uploadAddress
   npx convex run pictures:keep '{"name": "p017", "storageId": "<what the upload answered>"}'
   npx convex run pictures:check
   ```
5. **Switch it on**, on a database with no players in it yet: a creature or a place from the other world means nothing here.
   ```bash
   npx convex env set SEALED_WORLD on
   npx convex run theWorld:check
   ```

6. **Ask what is still left** before anybody signs up. It answers with everything that still belongs to trying the game out, such as test tools that are on, and with an empty list when nothing does:
   ```bash
   npx convex run seasonReady:check
   ```

**In code,** ask `convex/theWorld.ts` for skills, maps and wild creatures, and never import a content file. A function that uses neither `findPlayer` nor `requireUserId` calls `openWorld()` first. A skill goes to a browser only through `convex/discovery.ts`, and a picture that could give something away only through `convex/pictures.ts`.

## Sealed boss files

A boss is saved scrambled, as `<name>.sealed.json`, so that nobody can read it by opening it. Only the server can open it, with a key kept in the Convex deployment's private settings.

1. **Make the key of a server, once.** Do not repeat it later: a new key cannot open files sealed with the old one. None of this shows a key on screen.
   - **A test server or your own laptop:**
     ```bash
     npm run -s boss new-key | npx convex env set BOSS_FILE_KEY
     ```
   - **The live server has a key of its own, never a copy of a test server's** (`docs/SEASON_1_READY.md`). Put a new one on the clipboard, and save it in your password manager at once: without it nothing sealed for the live game can ever be opened again.
     ```bash
     npm run -s boss new-key | pbcopy
     ```
     Then give that same one to the live server, and copy something else afterwards:
     ```bash
     pbpaste | npx convex env set BOSS_FILE_KEY --prod
     ```

   A sealed file opens only on a server that has the key it was sealed with.
2. **Seal a boss.** Keep the readable file outside this folder; the tool refuses it otherwise. To seal it for the live server, write `BOSS_FILE_KEY --prod` inside the brackets.
   ```bash
   BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" npm run boss seal ~/boss.json content/encounters/region-2-boss.sealed.json
   ```
3. **Delete the readable file**, and add the sealed one to the list in `convex/bosses.ts`, under the name the region file gives its boss (`bossRef`).
4. **Check that the server can open it.** This answers only "opens" or "does not open".
   ```bash
   npx convex run bosses:check
   ```

The boss of the practice world needs none of this: it is an open file, listed in `convex/bossEncounters.ts`. It comes before a sealed boss with the same name, so take it out of that list to try a sealed one there.

From then on the boss's tile offers the fight, and the server opens the file whenever it needs the boss. If the file does not open, or the boss inside does not fit the public limits, the tile does nothing.

## Photos on entries

A player can put one photo on their own entry, as proof (`convex/photos.ts`). Every signed-in player can open it. A photo never gets a web address: the server sends the photo itself, and checks who asks each time. It is deleted when it is replaced or taken off, when its entry is removed, and after `PHOTO_KEPT_DAYS` (`packages/game-rules/src/photo.ts`).

- **Whoever can open the Convex dashboard can see the photos,** and so can a player who saves one to their own phone.
- **Photos are in the daily backup** (`scripts/README.md`), so a deleted photo stays in the locked copies made before that. They also count towards the size a copy may have, 95 MB: about 550 photos at 170 KB each.

## Errors players ran into

When the game breaks for a player, the error page tells the server, which saves what failed (`convex/errors.ts`). The list is on the profile page, for the players named in a private setting only. Without the setting nobody sees it, but the errors are still saved.

1. **Say who may read them:** the names they sign in with, with commas between them. For the live server add `--prod`.
   ```bash
   npx convex env set ERROR_READERS "first,second,third,fourth"
   ```
2. **During the trial only,** let a saved error name skills and maps:
   ```bash
   npx convex env set ERROR_NAMES trial
   ```
3. **Before the secret world goes live,** take that away again (`docs/design/season-seed.md` section 4), and empty the `errors` table together with the rest of the trial:
   ```bash
   npx convex env remove ERROR_NAMES
   ```

## Help for testing: "Rush hatch" and the test tools

So that a few people can try everything without waiting: energy, levels, EX, the end of the day and starting over. They give no creature and lead to no boss: those are caught, bred and found, as in a season. They are in the game itself, under **Profile**, **Test tools**. **Make EX** is on the page of a skill, and **Rush hatch**, which makes an egg ready at once, is on the breeding page.

**In Season 0, the days before Season 1, they are on everywhere, the live site too, and nobody has to set anything** (`convex/testingHelp.ts`). They are off in the sealed world of a season, by themselves, unless `TESTING_HELP` says `on`.

- **To switch them off on one server at once,** without new code. For the live server add `--prod`:
  ```bash
  npx convex env set TESTING_HELP off
  ```
- **For Season 1,** make `TRYING_OUT` in `convex/testingHelp.ts` `false`, or take the help out. What was reached with it goes when the database is emptied for the season.

- They change only what belongs to whoever presses them.
- **Something's wrong**, in Profile, under the bell and in the log of a fight, is no test tool: it is on the live site too. It copies a short text for the family chat and sends nothing.
- **A tournament with one or two people:** open the site in a private window for each extra player, make a player there (`INVITE_CODE` is `everyone` on a test server). Both windows have to stay in sight, or a player counts as away.
- **Start over** needs new players to be able to join: with the invite code, or without one where everybody may. An old player who has played against others stays, empty and without a login, so that the others still see whom they played.
- **End my day** moves what you did back by one day. It does not give back energy wagered today, and eggs keep their time.

### Reaching a level for somebody else

The same as the button for levels, as a command, for somebody with access to the Convex project. A browser cannot call it, and it works where the test tools do.

```bash
npx convex run testServer:raiseLevel '{"displayName": "Tala", "totalLevel": 40}'
```

It gives just enough XP, to the lowest skills first, and never lowers a level. To try losing a level, tick a task first, run the command, then remove the task. The locked region also needs a win over the region 2 boss, which this does not give.
