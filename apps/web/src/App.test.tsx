import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

// Example test: copy this shape for new ones.
test("the app renders a blank page", () => {
  expect(renderToStaticMarkup(<App />)).toBe("<main></main>");
});
