# Convex Backend (`convex/`)

**Owner:** Kristian (`@kristiankintanar`)

Authoritative server code powered by **Convex Free** (`D-53`):
- Database schema & player saves
- Sign-in / authentication (Convex Auth)
- Server-only game mutations importing `packages/game-rules/` (XP, energy, battles, capture rolls, breeding, wagers)
- Automatic real-time updates across players
- Scheduled server timers (`ctx.scheduler.runAfter`) for live PvP turn timeouts (`D-34`), breeding hatch timers (`D-27`), and each player's own daily reset (`D-78`).

## The live site and its own database

`main` publishes the live site, with a live database of its own. `develop` and every other branch publish previews, which share one test database. `npm run build:site` keeps the two apart: only `main` may touch the live database, and it stops if the live key is missing.

**Turning it on, once.** Only Kristian does this. Leave step 3 until steps 1 and 2 are done, or the live site cannot be published.

1. **Make the live key.** In the Convex dashboard open the project, switch to its **Production** deployment, open **Settings**, find **Deploy keys** and generate one. It starts with `prod:`. Treat it like a password: never paste it in a chat, a card or a file.
2. **Give it to Cloudflare.** In the Pages project open **Settings**, then the variables, and add `CONVEX_DEPLOY_KEY` as a **secret** for **Production** only. Do not add it to Preview.
3. **Change the build command** in the same Cloudflare settings from `npm run build` to `npm run build:site`.
4. **Release.** Merge a pull request from `develop` into `main`. Cloudflare then updates the live database and publishes the site.
5. **Check it.** All four sign up on the live address. Accounts from the previews do not exist there, because it is a different database.

Settings kept in the test database are not copied either. Anything set there with `npx convex env set` has to be set again with `--prod` at the end.
