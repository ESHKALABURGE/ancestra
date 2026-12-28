import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { AppShell, HOME_DESTINATION } from "../ui-kit";
import type { OwnCreature } from "./CreatureLook";
import { HomeView, type HomeSkill, type HomeViewProps } from "./HomeScreen";
import { homeScreenCss } from "./homeScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));

const creature = (id: string, name: string, classId: string) => ({ id, name, classId, className: classId, parts: [] }) as unknown as OwnCreature;
const TEAM = [creature("a", "Cinder", "emberoth"), creature("b", "Mossy", "briaroth"), creature("c", "Breeze", "zephyrn")];
const SKILLS: HomeSkill[] = [
  { id: "running", label: "Running", done: true },
  { id: "tennis", label: "Tennis", done: false },
];

const props = (over: Partial<HomeViewProps> = {}): HomeViewProps => ({ team: TEAM, skills: SKILLS, onOpen: () => {}, ...over });
const html = (over?: Partial<HomeViewProps>) => renderToStaticMarkup(<HomeView {...props(over)} />).replace(/<style[\s\S]*?<\/style>/g, "");

interface Pressable {
  props: { children?: unknown; onClick?: () => void; className?: string };
}
/** Every element of the view that can be pressed, in order. */
function pressables(node: unknown): Pressable[] {
  if (Array.isArray(node)) return node.flatMap(pressables);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Pressable;
  return [...(element.props.onClick ? [element] : []), ...pressables(element.props.children)];
}

describe("the first page", () => {
  test("the whole team stands there in its own order, and the third looks at the others", () => {
    const out = html();
    expect([...out.matchAll(/data-place="(\d)" aria-label="([^"]+)"/g)].map((match) => [match[1], match[2]])).toEqual([
      ["0", "Cinder, open your team"],
      ["1", "Mossy, open your team"],
      ["2", "Breeze, open your team"],
    ]);
    expect(out.match(/data-facing="left"/g)).toHaveLength(1);
  });

  test("a skill with something logged today has its colour and a tick, the others are grey, and it is said in words", () => {
    const out = html();
    expect(out.match(/anc-medal--off/g)).toHaveLength(1);
    expect(out.match(/anc-medal__tick/g)).toHaveLength(1);
    expect(out).toContain('aria-label="Tasks. Done today: Running."');
    expect(html({ skills: [SKILLS[1]] })).toContain('aria-label="Tasks. Done today: nothing yet."');
  });

  test("creatures lead to the team, the medals to the tasks and the one big button into the world", () => {
    const onOpen = vi.fn();
    for (const { props: pressed } of pressables(HomeView(props({ onOpen })))) pressed.onClick?.();
    expect(onOpen.mock.calls.map(([id]) => id)).toEqual(["team", "team", "team", "tasks", "world"]);
  });

  test("with no energy to walk with, the big button leads to where energy comes from", () => {
    const onOpen = vi.fn();
    pressables(HomeView(props({ tired: true, onOpen }))).at(-1)?.props.onClick?.();
    expect(onOpen).toHaveBeenCalledWith("tasks");
    expect(html({ tired: true })).toContain("Earn energy");
    expect(html({ tired: true })).not.toContain("Explore");
  });

  test("without a team it says so and leads to where one is chosen", () => {
    const out = html({ team: [], empty: "Nobody here." });
    expect(out).toContain("Nobody here.");
    expect(out).not.toContain("anc-home__one");
    expect(out).toContain(">Explore</button>");
  });

  test("never scrolls, and has no em dash", () => {
    expect(homeScreenCss).toContain(".anc-frame__main:has(.anc-home) { overflow: hidden; }");
    expect(html() + homeScreenCss).not.toContain("\u2014");
  });
});

describe("the little house in the header", () => {
  const shell = (activeId: string) => renderToStaticMarkup(<AppShell activeId={activeId} onNavigate={() => {}} />);
  test("stands on every page but the first one", () => {
    expect(shell("tasks")).toContain('aria-label="Home"');
    expect(shell("profile")).toContain('aria-label="Home"');
    expect(shell(HOME_DESTINATION)).not.toContain('aria-label="Home"');
  });
});
