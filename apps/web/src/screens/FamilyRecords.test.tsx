import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { FamilyRecordsView, holderWords, type FamilyRecord } from "./FamilyRecords";
import { read } from "./pvpTestKit";

vi.mock("convex/react", () => ({ useAction: vi.fn(), useQuery: vi.fn(), useMutation: vi.fn() }));
const holder = (name: string, you = false) => ({ id: name as FamilyRecord["holders"][number]["id"], name, you });
const view = (...records: FamilyRecord[]) => read(renderToStaticMarkup(<FamilyRecordsView records={records} people={[{ id: "Ada" }, { id: "Bea" }]} onBack={() => {}} />).replace(/<style[\s\S]*?<\/style>/g, ""));

test("a record says what it is, how much, who holds it, and quietly your own", () => {
  const words = view({ id: "kmInAWeek", value: 42, holders: [holder("Bea")], yours: 12 });
  expect(words).toContain("Most km in a week Runs that name a distance 42 km B Bea You: 12 km");
});

test("one nobody holds yet says so, and shows no number", () => {
  expect(view({ id: "wins", value: null, holders: [] })).toMatch(/Most PvP wins Nobody yet/);
});

test("a tie is shared, and you are called you", () => {
  expect(holderWords([holder("Ada", true), holder("Bea")])).toBe("You and Bea");
  expect(view({ id: "caught", value: 7, holders: [holder("Ada", true), holder("Bea")] })).toContain("7 A B You and Bea");
});

test("each skill shows its days in a month and its level", () => {
  const words = view(
    { id: "daysInAMonth", lifeSkillId: "golf", value: 1, holders: [holder("Bea")] },
    { id: "level", lifeSkillId: "golf", value: 6, holders: [holder("Ada", true)] },
  );
  expect(words).toContain("Golf B 1 day Bea A Level 6 You");
});

test("who was first to beat a boss is shown with the day", () => {
  expect(view({ id: "firstBoss", value: new Date(2027, 0, 9, 12).getTime(), holders: [holder("Bea")] })).toContain("First to beat a boss 9 Jan B Bea");
});
