// Puts the newest server code on the test server (#506). Run by .github/workflows/update-test-server.yml after every
// merge into develop, never by hand. Everything here is about one thing: it must never touch the live server.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const UPDATE = ["npx", "convex", "deploy"];
const HOW = 'See "The test server updates itself" in scripts/README.md.';

/**
 * What to run, or why not. A key looks like `dev:some-animal-123|...`: what kind of server it is for, which one, and
 * then the secret part. No problem ever repeats any of the key.
 */
export function testServerUpdate(env) {
  const key = env.CONVEX_DEPLOY_KEY;
  if (!key) return { problem: `The secret CONVEX_TEST_DEPLOY_KEY is missing on GitHub. ${HOW}` };
  if (key.startsWith("prod:")) {
    return { problem: "This is the key of the LIVE server, so nothing was updated. Take it off GitHub and delete it in Convex." };
  }
  const [, name] = key.match(/^dev:([a-z0-9-]+)\|./) ?? [];
  if (!name) return { problem: `CONVEX_TEST_DEPLOY_KEY is not the key of a test server. It has to start with dev: ${HOW}` };
  // Everyone's own trial server has a key that starts with dev: too, so the name has to match as well.
  const expected = env.TEST_SERVER_NAME?.trim().replace(/^dev:/, "");
  if (!expected) return { problem: `The variable TEST_SERVER_NAME is missing on GitHub. ${HOW}` };
  if (name !== expected) return { problem: `CONVEX_TEST_DEPLOY_KEY is the key of another server than TEST_SERVER_NAME says. ${HOW}` };
  return { command: UPDATE };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const update = testServerUpdate(process.env);
  if ("problem" in update) {
    console.error(update.problem);
    process.exit(1);
  }
  const [program, ...args] = update.command;
  const { status } = spawnSync(program, args, { stdio: "inherit" });
  if (status === 0) console.log("The test server has the newest server code.");
  process.exit(status ?? 1);
}
