import { expect, test } from "vitest";
import { settling, TOO_SOON } from "./useSettled";

test("the second tap of a double tap does nothing to a button that came up in between, and a press on purpose does", () => {
  let now = 1000;
  const button = settling(() => now);
  button.shows("Join");
  now += TOO_SOON;
  expect(button.settled()).toBe(true);
  // "Join" was pressed, the server has answered, and now it is "Leave".
  now += 60;
  button.shows("Leave");
  expect(button.settled()).toBe(false);
  // Drawing the same thing again does not start over, or a clock on the page would keep it shut for ever.
  now += TOO_SOON - 1;
  button.shows("Leave");
  expect(button.settled()).toBe(false);
  now += 1;
  expect(button.settled()).toBe(true);
});

test("nothing on the screen yet cannot be pressed", () => expect(settling().settled()).toBe(false));
