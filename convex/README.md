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
