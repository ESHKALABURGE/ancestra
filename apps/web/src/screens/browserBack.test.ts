import { expect, test } from "vitest";
import { keepPage, pageIn } from "./browserBack";

/** As much of a browser's history as this needs. */
function madeUpHistory(state: unknown = null) {
  const pages = [state];
  return {
    pages,
    get state() {
      return pages.at(-1);
    },
    pushState: (next: unknown) => void pages.push(next),
    replaceState: (next: unknown) => void (pages[pages.length - 1] = next),
  };
}

test("Back in the browser goes to the page before, and not out of the game", () => {
  const history = madeUpHistory();
  for (const page of ["home", "tasks", "tasks", "pvp"]) keepPage(history, page, page === "home");
  expect(history.pages.map(pageIn)).toEqual(["home", "tasks", "pvp"]);
  // Back: the browser has gone there already, so the page it opens is not kept a second time.
  history.pages.pop();
  keepPage(history, pageIn(history.state)!, false);
  expect(history.pages.map(pageIn)).toEqual(["home", "tasks"]);
});

test("loading the game again adds nothing, and what is not from the game is left alone", () => {
  const history = madeUpHistory({ page: "pvp" });
  keepPage(history, "home", true);
  expect(history.pages.map(pageIn)).toEqual(["home"]);
  for (const state of [null, undefined, 3, {}, { page: 4 }]) expect(pageIn(state)).toBeNull();
});
