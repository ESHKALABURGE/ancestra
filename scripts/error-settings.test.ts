import { expect, test } from "vitest";
import { errorSettings, showErrorDetails } from "./error-settings.ts";

test("previews and a laptop show the details", () => {
  for (const branch of ["develop", "feature/main", "main-2"]) expect(showErrorDetails({ CF_PAGES_BRANCH: branch })).toBe(true);
  expect(showErrorDetails({}, true)).toBe(true);
});

test("the live site never does", () => {
  expect(showErrorDetails({ CF_PAGES_BRANCH: "main" })).toBe(false);
  expect(showErrorDetails({ CF_PAGES_BRANCH: "main" }, true)).toBe(false);
});

test("a build that does not know where it is for acts as the live site", () => {
  expect(showErrorDetails({})).toBe(false);
  expect(showErrorDetails({ CF_PAGES_BRANCH: "" })).toBe(false);
});

test("the website gets a plain yes or no, and only the start of a real commit", () => {
  expect(errorSettings({ CF_PAGES_BRANCH: "develop", CF_PAGES_COMMIT_SHA: "0123456789abcdef" })).toEqual({
    __SHOW_ERROR_DETAILS__: "true",
    __SITE_VERSION__: '"0123456"',
  });
  expect(errorSettings({ CF_PAGES_COMMIT_SHA: "not a commit" })).toEqual({ __SHOW_ERROR_DETAILS__: "false", __SITE_VERSION__: '""' });
});
