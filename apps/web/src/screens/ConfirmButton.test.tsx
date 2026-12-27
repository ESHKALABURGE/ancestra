import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { boostSureWords, boostYesWords } from "./captureWords";
import { ConfirmButton, GO_BACK } from "./ConfirmButton";
import { sureWords } from "./pvpWords";

const page = (asking: boolean, disabled = false) =>
  renderToStaticMarkup(
    <ConfirmButton
      label="Give up"
      spokenName="Give up the match"
      question={sureWords("Giving up")}
      yes="Yes, give up"
      variant="danger"
      disabled={disabled}
      onConfirm={() => {
        throw new Error("Nothing is done without a press.");
      }}
      asking={asking}
    />,
  );
const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(([, attributes, label]) => [label, attributes.includes("disabled")]);

test("it is one button until it is pressed, and asks nothing", () => {
  expect(buttons(page(false))).toEqual([["Give up", false]]);
  expect(page(false)).toContain('aria-label="Give up the match"');
  expect(page(false)).not.toContain("Are you sure?");
});

test("once pressed it asks, says exactly what going ahead does, and can be called off", () => {
  expect(page(true)).toContain("Are you sure? Giving up cannot be undone.");
  expect(buttons(page(true))).toEqual([["Yes, give up", false], [GO_BACK, false]]);
});

test("nothing can be pressed while a choice is being sent", () => {
  expect(buttons(page(false, true))).toEqual([["Give up", true]]);
  expect(buttons(page(true, true))).toEqual([["Yes, give up", true], [GO_BACK, true]]);
});

test("a boosted capture is asked about with the energy it takes", () => {
  expect(boostSureWords(15)).toBe("Are you sure? 15 energy is spent whether or not the capture works.");
  expect(boostYesWords(15)).toBe("Yes, spend 15 energy");
});
