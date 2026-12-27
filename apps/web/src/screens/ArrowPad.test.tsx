import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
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
  for (const label of ["Up", "Left", "Right", "Down"]) pad[label]();
  expect(onMove.mock.calls).toEqual([["up"], ["left"], ["right"], ["down"]]);
});

test("the arrows are off during a fight", () => {
  const off = (disabled: boolean) =>
    renderToStaticMarkup(<ArrowPad disabled={disabled} onMove={() => {}} />).match(/<button[^>]* disabled=""/g)?.length;
  expect(off(true)).toBe(4);
  expect(off(false)).toBeUndefined();
});
