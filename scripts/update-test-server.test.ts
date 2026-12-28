import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { testServerUpdate } from "./update-test-server.mjs";

const TEST_SERVER_NAME = "some-animal-123";
const withKey = (CONVEX_DEPLOY_KEY?: string, name: string | undefined = TEST_SERVER_NAME) =>
  testServerUpdate({ CONVEX_DEPLOY_KEY, TEST_SERVER_NAME: name });

test("the key of the test server updates it", () => {
  const update = { command: ["npx", "convex", "deploy"] };
  expect(withKey("dev:some-animal-123|not-a-real-key")).toEqual(update);
  expect(withKey("dev:some-animal-123|not-a-real-key", " dev:some-animal-123 ")).toEqual(update);
});

test("the live key never updates anything", () => {
  expect(withKey("prod:some-animal-123|not-a-real-key")).toMatchObject({ problem: expect.stringContaining("LIVE") });
});

test("any other key is refused", () => {
  const others = ["project:team:game|x", "preview:team:game|x", "preview:some-animal-123|x", "custom:some-animal-123|x", "x", "some-animal-123|x", " dev:some-animal-123|x", "dev:some-animal-123|", "dev:|x"];
  for (const key of others) expect(withKey(key), key).toMatchObject({ problem: expect.stringContaining("not the key of a test server") });
  expect(withKey("dev:own-trial-server-9|x")).toMatchObject({ problem: expect.stringContaining("another server") });
});

test("a missing key or name stops it and says which", () => {
  for (const none of [undefined, ""]) expect(withKey(none)).toMatchObject({ problem: expect.stringContaining("CONVEX_TEST_DEPLOY_KEY is missing") });
  expect(testServerUpdate({ CONVEX_DEPLOY_KEY: "dev:some-animal-123|x" })).toMatchObject({ problem: expect.stringContaining("TEST_SERVER_NAME is missing") });
});

test("a problem never repeats any of the key", () => {
  for (const key of ["prod:live-animal-9|secret", "dev:live-animal-9|secret", "live-animal-9|secret"]) {
    expect(JSON.stringify(withKey(key))).not.toMatch(/secret"|live-animal-9/);
  }
});

test("it runs only after a merge into develop, and only its last step gets the key", () => {
  const workflow = readFileSync(new URL("../.github/workflows/update-test-server.yml", import.meta.url), "utf8");
  const settings = workflow.replace(/^\s*#.*$/gm, "");
  expect(settings).toContain("on:\n  push:\n    branches: [develop]\n");
  expect(settings).not.toMatch(/pull_request|workflow_run|workflow_dispatch|write/);
  expect(settings.match(/secrets\./g)).toHaveLength(1);
});
