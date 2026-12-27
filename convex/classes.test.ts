/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { PLACEHOLDER_CLASSES } from "../packages/game-rules/src/placeholders/placeholder-classes.ts";
import { CLASSES } from "./classes";

const placeholderIds = PLACEHOLDER_CLASSES.map((placeholder) => placeholder.id);

test("the real class list holds no made-up placeholder class", () => {
  expect(CLASSES.filter((creatureClass) => placeholderIds.includes(creatureClass.id))).toEqual([]);
});

test("nothing in the running game reads the placeholder folder: only tests may", () => {
  const code = import.meta.glob<string>(["./**/*.ts", "../apps/web/src/**/*.{ts,tsx}"], {
    query: "?raw",
    import: "default",
    eager: true,
  });
  // Tests and test helpers have two dots in their file name, and Convex leaves those out of the running game.
  const running = Object.keys(code).filter((path) => /\/[^./]+\.tsx?$/.test(path) && !path.includes("/_generated/"));
  expect(running).toContain("./classes.ts");
  expect(running).toContain("../apps/web/src/screens/Game.tsx");
  expect(running).not.toContain("./test.classes.ts");

  const readsPlaceholders = /(from|import)\s*\(?\s*["'][^"']*placeholder/;
  expect(running.filter((path) => readsPlaceholders.test(code[path]))).toEqual([]);
});
