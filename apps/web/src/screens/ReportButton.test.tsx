import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { notePage, notePlayer } from "../errors/crash";
import { forgetTrail } from "../errors/steps";
import { NotificationsDrawer, NotificationsPane } from "../ui-kit";
import { FightLog } from "./FightLog";
import { NEWS } from "./patchNotes";
import { ByHand, ReportButton, REPORT_WORDS, textNow } from "./ReportButton";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));
const BUTTON = "Something&#x27;s wrong";

afterEach(() => {
  vi.unstubAllGlobals();
  notePlayer(undefined);
  forgetTrail();
});

test("the text is about this page, this player and this screen", () => {
  vi.stubGlobal("window", { innerWidth: 1440, innerHeight: 860 });
  vi.stubGlobal("navigator", { userAgent: "" });
  notePage("team");
  notePlayer("Tala");
  const text = textNow();
  for (const line of ["Page: team", "Player: Tala", `Version: ${NEWS.releases[0].version}`, "1440x860, a browser"]) expect(text).toContain(line);
  expect(text).toMatch(/\n\nWhat went wrong: $/);
});

test("before it is pressed there is only the button", () => {
  const html = renderToStaticMarkup(<ReportButton />);
  expect(html).toContain(BUTTON);
  for (const words of [REPORT_WORDS.copied, REPORT_WORDS.byHand, "<textarea"]) expect(html).not.toContain(words);
});

test("where the browser refuses to copy, the text is there to copy by hand and cannot be changed by accident", () => {
  const html = renderToStaticMarkup(<ByHand text={"Page: team\n\nWhat went wrong: "} />);
  expect(html).toMatch(/<textarea[^>]*readOnly/i);
  expect(html).toContain("Page: team");
});

test("it is under the notifications, also when there are none, and in the log of a fight, where a phone has no bell", () => {
  const report = <ReportButton />;
  expect(renderToStaticMarkup(<NotificationsPane items={[]}>{report}</NotificationsPane>)).toContain(BUTTON);
  expect(renderToStaticMarkup(<NotificationsDrawer open onClose={vi.fn()} items={[]} children={report} />)).toContain(BUTTON);
  expect(renderToStaticMarkup(<FightLog events={[]} creatures={[]} partsById={new Map()} nameOf={(id) => id} sentence={() => ""} open onOpen={vi.fn()} />)).toContain(BUTTON);
});
