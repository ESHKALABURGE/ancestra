import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { NotificationView } from "../ui-kit";
import { ObjectionCall } from "./ObjectionCall";

const about = (id: string, more: Partial<NotificationView> = {}): NotificationView => ({ id, kind: "objection", who: "Bea", task: "Ran 5 km", text: "You were at home.", at: 0, unread: true, ...more });
const call = (items: NotificationView[] | undefined, wait = false) =>
  renderToStaticMarkup(<ObjectionCall items={items} wait={wait} onOpen={vi.fn()} />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("a new objection calls with who and what, and several are counted", () => {
  expect(call([about("a")])).toContain("Bea objected Ran 5 km");
  expect(call([about("a"), about("b"), about("c", { unread: false })])).toContain("2 new objections");
});

test("it is quiet about what was read, about replies, while they fight, and before the server has answered", () => {
  for (const items of [undefined, [], [about("a", { unread: false })], [about("a", { kind: "reply" })]]) expect(call(items).trim()).toBe("");
  expect(call([about("a")], true).trim()).toBe("");
});
