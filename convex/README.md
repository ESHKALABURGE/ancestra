# Convex Backend (`convex/`)

**Owner:** Kristian (`@kristiankintanar`)

Authoritative server code powered by **Convex Free** (`D-53`):
- Database schema & player saves
- Sign-in / authentication (Convex Auth)
- Server-only game mutations importing `packages/game-rules/` (XP, energy, battles, capture rolls, breeding, wagers)
- Automatic real-time updates across players
- Scheduled server timers (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and each player's own daily reset (`D-78`).

## Sealed boss files

A boss is saved scrambled, as `<name>.sealed.json`, so that nobody can read it by opening it. Only the server can open it, with a key kept in the Convex deployment's private settings.

1. **Make the key once, for the whole project.** This never shows it on screen. Do not repeat it later: a new key cannot open bosses sealed with the old one.
   ```bash
   npm run -s boss new-key | npx convex env set BOSS_FILE_KEY
   ```
   Then store that same key on every other deployment, so that each of them can open the same boss. For the live one:
   ```bash
   npx convex env get BOSS_FILE_KEY | npx convex env set BOSS_FILE_KEY --prod
   ```
2. **Seal a boss.** Keep the readable file outside this folder; the tool refuses it otherwise.
   ```bash
   BOSS_FILE_KEY="$(npx convex env get BOSS_FILE_KEY)" npm run boss seal ~/boss.json content/encounters/region-2-boss.sealed.json
   ```
3. **Delete the readable file**, and add the sealed one to the list in `convex/bosses.ts`, under the name the region file gives its boss (`bossRef`).
4. **Check that the server can open it.** This answers only "opens" or "does not open".
   ```bash
   npx convex run bosses:check
   ```

From then on the boss's tile offers the fight, and the server opens the file whenever it needs the boss. If the file does not open, or the boss inside does not fit the public limits, the tile does nothing.

## Reaching a level on the test server

Breeding, rare creatures and the locked region open at the total levels in `content/economy.json`, which take weeks of tasks. To try them sooner, somebody with access to the Convex project can give a player the XP. It is a command, not a button: a browser cannot call it.

1. **Mark the test server, once.** Never do this on the live one (no `--prod`): without it, the command refuses to run.
   ```bash
   npx convex env set TEST_SERVER yes
   ```
2. **Raise a player to a total level**, by the name they have in the game:
   ```bash
   npx convex run testServer:raiseLevel '{"displayName": "Tala", "totalLevel": 40}'
   ```

It gives just enough XP, to the lowest skills first, and never lowers a level. To try losing a level, tick a task first, run the command, then remove the task. The locked region also needs a win over the region 2 boss, which this does not give.
