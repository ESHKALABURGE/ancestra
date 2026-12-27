import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

// Example test: copy this shape for new ones.
test("the app opens on Tasks inside the app frame", () => {
  const out = renderToStaticMarkup(<App />);
  expect(out).toContain("<style data-ancestra-ui-kit");
  expect(out).toContain('<h1 class="anc-frame__title">Tasks</h1>');
  expect(out).toContain('<nav aria-label="Primary">');
  expect(out).toContain("Tasks: this screen is not built yet.");
});

test("with no player data the header shows dashes, never made-up numbers", () => {
  const out = renderToStaticMarkup(<App />);
  expect(out).toContain('<span class="anc-status__num">—</span>');
  expect(out).not.toMatch(/anc-status__num">\d/);
});

test("passes player status through to the header", () => {
  const out = renderToStaticMarkup(<App status={{ energy: 12, totalLevel: 7, displayName: "Ana" }} initialDestination="world" />);
  expect(out).toContain('<h1 class="anc-frame__title">World</h1>');
  expect(out).toContain('<span class="anc-status__num">12</span>');
  expect(out).toContain('<span class="anc-status__num">7</span>');
  expect(out).toContain('aria-label="Profile, Ana"');
});
