import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PHONE_MAX_WIDTH } from "./styles";

type Kept = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };
let saved: Map<string, string>;
let narrow: boolean;
let page: { dataset: Record<string, string>; setAttribute: (name: string, value: string) => void };
let onWidth: () => void;
let onStorage: () => void;
const blocked: Kept = {
  getItem: () => {
    throw new Error("The browser refuses.");
  },
  setItem: () => {
    throw new Error("The browser refuses.");
  },
};

/** The game opened in a browser of this width. A new one each time, as after a reload. */
async function open(phone: boolean, storage?: Kept) {
  narrow = phone;
  const matchMedia = (query: string) => ({
    get matches() {
      return query === `(max-width: ${PHONE_MAX_WIDTH})` && narrow;
    },
    addEventListener: (_: string, listener: () => void) => void (onWidth = listener),
    removeEventListener: () => {},
  });
  page = { dataset: {}, setAttribute: (name, value) => void (page.dataset[name.replace("data-", "")] = value) };
  vi.stubGlobal("localStorage", storage ?? { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) });
  vi.stubGlobal("matchMedia", matchMedia);
  vi.stubGlobal("window", { matchMedia, addEventListener: (_: string, listener: () => void) => void (onStorage = listener), removeEventListener: () => {} });
  vi.stubGlobal("document", { documentElement: page });
  vi.resetModules();
  const look = await import("./look");
  look.startLook();
  return look;
}

beforeEach(() => void (saved = new Map()));
afterEach(() => vi.unstubAllGlobals());

describe("dark or cream", () => {
  test("until somebody chooses, a phone is dark and a computer is cream", async () => {
    await open(true);
    expect(page.dataset.look).toBe("dark");
    await open(false);
    expect(page.dataset.look).toBe("cream");
    expect([...saved]).toEqual([]);
  });

  test("without a choice the look follows the width of the window", async () => {
    await open(false);
    narrow = true;
    onWidth();
    expect(page.dataset.look).toBe("dark");
  });

  test("a choice shows at once, holds whatever the width, and is still there after a reload", async () => {
    const { chooseLook, currentLook } = await open(true);
    chooseLook("cream");
    expect(page.dataset.look).toBe("cream");
    expect(currentLook()).toBe("cream");
    await open(true);
    expect(page.dataset.look).toBe("cream");
    (await open(false)).chooseLook("dark");
    onWidth();
    expect(page.dataset.look).toBe("dark");
  });

  test("a choice in another tab shows here too", async () => {
    await open(false);
    saved.set("ancestra.look", "dark");
    onStorage();
    expect(page.dataset.look).toBe("dark");
  });

  test("a browser that keeps nothing still shows the default and the choice, until it is closed", async () => {
    const { chooseLook } = await open(true, blocked);
    expect(page.dataset.look).toBe("dark");
    chooseLook("cream");
    expect(page.dataset.look).toBe("cream");
    onWidth();
    expect(page.dataset.look).toBe("cream");
    await open(true, blocked);
    expect(page.dataset.look).toBe("dark");
  });

  test("something else under its name is not a look", async () => {
    saved.set("ancestra.look", "purple");
    await open(true);
    expect(page.dataset.look).toBe("dark");
  });

  test("index.html decides the same before anything is drawn, so no other look shows first", async () => {
    const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
    const head = html.slice(0, html.indexOf("</head>"));
    const script = /<script>([\s\S]*?)<\/script>/.exec(head)![1]!;
    for (const phone of [true, false])
      for (const kept of [null, "dark", "cream", "purple", "blocked"]) {
        saved = new Map(kept && kept !== "blocked" ? [["ancestra.look", kept]] : []);
        await open(phone, kept === "blocked" ? blocked : undefined);
        const inTheGame = page.dataset.look;
        page.dataset = {};
        new Function(script)();
        expect(page.dataset.look, `${phone ? "phone" : "computer"}, ${kept}`).toBe(inTheGame);
      }
  });
});
