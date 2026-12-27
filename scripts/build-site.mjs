// Builds the website on Cloudflare (#141). Cloudflare runs the same command for the live site and for every preview,
// so this is what keeps them apart: only `main` may touch the live database. Run by: npm run build:site
// Plain JavaScript, so that it runs whichever version of Node.js Cloudflare uses.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const JUST_THE_SITE = ["npm", "run", "build"];
/** Puts the server code on the live database, and builds the site with that database's address in it. */
const SITE_AND_LIVE_DATABASE = ["npx", "convex", "deploy", "--cmd", "npm run build"];

/** What to run for this branch. Cloudflare fills in CF_PAGES_BRANCH; Kristian sets CONVEX_DEPLOY_KEY for Production only. */
export function siteBuild(env) {
  // A preview is built against the shared test database, whose address is in VITE_CONVEX_URL. It never uses a deploy key.
  if (env.CF_PAGES_BRANCH !== "main") return { command: JUST_THE_SITE };
  if (!env.CONVEX_DEPLOY_KEY) {
    return { problem: "The live site needs CONVEX_DEPLOY_KEY in Cloudflare's Production settings. See scripts/README.md." };
  }
  if (!env.CONVEX_DEPLOY_KEY.startsWith("prod:")) {
    return { problem: "CONVEX_DEPLOY_KEY is not the key of a live database. The live site needs one that starts with prod:" };
  }
  return { command: SITE_AND_LIVE_DATABASE };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const build = siteBuild(process.env);
  if ("problem" in build) {
    console.error(build.problem);
    process.exit(1);
  }
  const [program, ...args] = build.command;
  process.exit(spawnSync(program, args, { stdio: "inherit" }).status ?? 1);
}
