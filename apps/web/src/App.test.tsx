import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

test("without a database address the app says so instead of showing a blank page", () => {
  expect(renderToStaticMarkup(<App databaseUrl="" />)).toContain("Not connected");
});
