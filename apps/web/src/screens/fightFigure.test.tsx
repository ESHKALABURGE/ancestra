import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { FittedFigure } from "./FightStage";
import { fightScreenCss } from "./fightScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

const SRC = join(__dirname, "..");
const styleFiles = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((file) => /styles\.ts$|\.css$/i.test(file));

test("a creature on the stage gets its size from the box that is measured", () => {
  expect(renderToStaticMarkup(<FittedFigure>it</FittedFigure>)).toBe('<span class="anc-b-figure__sprite-wrap">it</span>');
  expect(fightScreenCss).toMatch(/\.anc-b-figure__sprite \{[^}]*transform: scale\(var\(--fit, 1\)\)/);
});

test("no style sheet works out a size with angles: Safari gets it wrong, and turns what it scales upside down", () => {
  expect(styleFiles.length).toBeGreaterThan(5);
  for (const file of styleFiles) expect(readFileSync(join(SRC, file), "utf8"), file).not.toMatch(/\b(tan|atan2?)\(/);
});
