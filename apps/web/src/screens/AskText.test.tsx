import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { AskText } from "./AskText";
import { GO_BACK } from "./ConfirmButton";
import { buttonsIn, read } from "./pvpTestKit";

const page = (asking: boolean, disabled = false) =>
  renderToStaticMarkup(
    <AskText
      label="Object"
      spokenName="Object to a run"
      question="Why do you object?"
      yes="Send objection"
      disabled={disabled}
      onSend={() => {
        throw new Error("Nothing is sent without a press.");
      }}
      asking={asking}
    />,
  );

test("it is one button until it is pressed", () => {
  expect(buttonsIn(page(false))).toEqual([{ label: "Object", name: "Object to a run", disabled: false }]);
  expect(page(false)).not.toContain("<input");
});

test("once pressed it asks for the text, which cannot be empty, and can be called off", () => {
  const html = page(true);
  expect(read(html)).toContain("Why do you object?");
  expect(html).toMatch(/<input[^>]*required/);
  expect(buttonsIn(html).map((button) => button.label)).toEqual(["Send objection", GO_BACK]);
});

test("nothing can be pressed while something is being sent", () => {
  expect(buttonsIn(page(true, true)).every((button) => button.disabled)).toBe(true);
});
