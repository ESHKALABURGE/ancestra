import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { DIRECTIONS, type Direction } from "../../../../packages/game-rules/src/walking.ts";
import { ArrowPad } from "./ArrowPad";

/** Every button in the pad, by the name read aloud. */
function buttons(node: ReactNode): Record<string, () => void> {
  if (Array.isArray(node)) return Object.assign({}, ...node.map(buttons));
  if (!isValidElement(node)) return {};
  const props = (node as ReactElement<{ "aria-label"?: string; onClick?: () => void; children?: ReactNode }>).props;
  if (props.onClick) return { [props["aria-label"] ?? ""]: props.onClick };
  return buttons(props.children);
}

test("each arrow walks its own way", () => {
  const onMove = vi.fn();
  const pad = buttons(ArrowPad({ disabled: false, onMove }));
  const label = (direction: Direction) => direction[0].toUpperCase() + direction.slice(1).replace("-", " and ");
  for (const direction of DIRECTIONS) pad[label(direction)]();
  expect(onMove.mock.calls).toEqual(DIRECTIONS.map((direction) => [direction]));
});

test("the arrows are off during a fight", () => {
  const off = (disabled: boolean) =>
    renderToStaticMarkup(<ArrowPad disabled={disabled} onMove={() => {}} />).match(/<button[^>]* disabled=""/g)?.length;
  expect(off(true)).toBe(8);
  expect(off(false)).toBeUndefined();
});
