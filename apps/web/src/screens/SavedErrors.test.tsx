import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SavedErrorList, SavedErrors } from "./SavedErrors";

vi.mock("convex/react", () => ({ useQuery: vi.fn() }));

const ERROR = {
  id: "e1",
  who: "Luis",
  part: "server" as const,
  page: "world",
  serverFunction: "walk:move",
  kind: "TypeError",
  places: ["handler convex/walk.ts:120:7"],
  times: 3,
  firstAt: Date.parse("2026-12-28T04:00:00Z"),
  lastAt: Date.parse("2026-12-28T05:00:00Z"),
};
const shown = (answer: unknown) => {
  vi.mocked(useQuery).mockReturnValue(answer as never);
  return renderToStaticMarkup(<SavedErrors />);
};

test("a player who may not read them, or whose answer is still on its way, sees nothing", () => {
  expect(shown(null)).toBe("");
  expect(shown(undefined)).toBe("");
});

test("a reader sees how many there are, or that there are none", () => {
  expect(shown([])).toContain("None so far.");
  expect(shown([ERROR])).toContain("Show them (1)");
});

test("each one says who it was, the page, what failed and how often", () => {
  const list = renderToStaticMarkup(<SavedErrorList errors={[ERROR]} />);
  for (const part of ["Luis", "world", "walk:move", "3 times", "handler convex/walk.ts:120:7"]) expect(list).toContain(part);
  expect(list).not.toContain("Skills in the team");
});
