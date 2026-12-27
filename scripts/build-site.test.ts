import { expect, test } from "vitest";
import { siteBuild } from "./build-site.mjs";

const live = "prod:some-animal-123|not-a-real-key";
const usesLiveDatabase = (env: Record<string, string>) => {
  const build = siteBuild(env);
  return "command" in build && build.command.includes("deploy");
};

test("only main puts its server code on the live database", () => {
  expect(usesLiveDatabase({ CF_PAGES_BRANCH: "main", CONVEX_DEPLOY_KEY: live })).toBe(true);
});

test("a preview never touches the live database, even if it is given the live key by mistake", () => {
  for (const branch of ["develop", "feature/main", "main-2", ""]) {
    expect(siteBuild({ CF_PAGES_BRANCH: branch, CONVEX_DEPLOY_KEY: live })).toEqual({ command: ["npm", "run", "build"] });
  }
  expect(siteBuild({ CONVEX_DEPLOY_KEY: live })).toEqual({ command: ["npm", "run", "build"] });
});

test("main without the live key stops, instead of publishing a site with no database", () => {
  expect(siteBuild({ CF_PAGES_BRANCH: "main" })).toMatchObject({ problem: expect.stringContaining("CONVEX_DEPLOY_KEY") });
  expect(siteBuild({ CF_PAGES_BRANCH: "main", CONVEX_DEPLOY_KEY: "dev:some-animal-123|x" })).toMatchObject({
    problem: expect.stringContaining("prod:"),
  });
});

test("a problem never repeats the key", () => {
  expect(JSON.stringify(siteBuild({ CF_PAGES_BRANCH: "main", CONVEX_DEPLOY_KEY: "dev:some-animal-123|secret" }))).not.toContain("secret");
});
