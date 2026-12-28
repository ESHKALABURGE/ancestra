import { afterEach, expect, test, vi } from "vitest";
import { testingHelpOn } from "./testingHelp";

afterEach(() => vi.unstubAllEnvs());

// SEASON 1: the first line becomes `false` when TRYING_OUT does.
test.each([
  { TESTING_HELP: undefined, SEALED_WORLD: undefined, on: true },
  { TESTING_HELP: "", SEALED_WORLD: "off", on: true },
  { TESTING_HELP: undefined, SEALED_WORLD: "on", on: false },
  { TESTING_HELP: "yes", SEALED_WORLD: "on", on: false },
  { TESTING_HELP: "off", SEALED_WORLD: undefined, on: false },
  { TESTING_HELP: "on", SEALED_WORLD: "on", on: true },
])("with $TESTING_HELP and a sealed world $SEALED_WORLD the help for testing is on: $on", ({ on, ...settings }) => {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  expect(testingHelpOn()).toBe(on);
});
