import { isValidElement, type ReactElement } from "react";
import { CARD_SYMBOLS } from "./HowToPlayGuide";
import { SKILL_METRIC_KINDS } from "./SkillCardIcons";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AppShellProps } from "./AppShell";
import type { GuideKeyEventLike, HowToPlayGuideProps } from "./HowToPlayGuide";

// Dual-mode React hook shim: delegates to real React during renderToStaticMarkup SSR tests,
// and enables deterministic stateful interaction testing in Node without extra DOM dependencies.
const hookState: {
  active: boolean;
  states: unknown[];
  cursor: number;
  effectCleanups: Array<(() => void) | void>;
  pendingEffects: Array<() => (() => void) | void>;
} = {
  active: false,
  states: [],
  cursor: 0,
  effectCleanups: [],
  pendingEffects: [],
};

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!hookState.active) return actual.useState(initial);
      const idx = hookState.cursor++;
      if (!(idx in hookState.states)) {
        hookState.states[idx] = typeof initial === "function" ? (initial as () => T)() : initial;
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = hookState.states[idx] as T;
        hookState.states[idx] = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      };
      return [hookState.states[idx] as T, setState] as const;
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps: readonly unknown[]) {
      if (!hookState.active) return actual.useCallback(fn, deps);
      return fn;
    },
    useRef<T>(initial: T) {
      return hookState.active ? { current: initial } : actual.useRef(initial);
    },
    useEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookState.active) return actual.useEffect(effect, deps);
      hookState.pendingEffects.push(effect);
    },
  };
});

import {
  AppShell,
  CLASS_ADVANTAGE_CIRCLE,
  GUIDE_TABS,
  HowToPlayGuide,
  StatusBar,
  ThemeStyles,
  breakpoints,
  cssVariables,
  lookVariables,
  howToPlayCss,
  isGuideEscapeKey,
  nextGuideTabId,
  prevGuideTabId,
} from "./index";

const html = (el: ReactElement) => renderToStaticMarkup(el);

function stripTags(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/\s+/g, " ")
    .trim();
}

type KeydownListener = (event: GuideKeyEventLike) => void;

function createFakeWindow() {
  const listeners = new Set<KeydownListener>();
  return {
    addEventListener(type: string, listener: KeydownListener) {
      if (type === "keydown") listeners.add(listener);
    },
    removeEventListener(type: string, listener: KeydownListener) {
      if (type === "keydown") listeners.delete(listener);
    },
    dispatchKeydown(event: GuideKeyEventLike) {
      for (const listener of [...listeners]) listener(event);
    },
    listenerCount() {
      return listeners.size;
    },
  };
}

function collect(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    collect(props.children, out);
    if (typeof node.type === "function") {
      collect((node.type as (p: unknown) => unknown)(node.props), out);
    }
  }
  return out;
}

function findByClass(tree: unknown, cls: string): ReactElement[] {
  return collect(tree).filter((el) => (el.props as { className?: string }).className?.split(" ").includes(cls));
}

function findByRole(tree: unknown, role: string): ReactElement[] {
  return collect(tree).filter((el) => (el.props as { role?: string }).role === role);
}

function flushEffects() {
  for (const cleanup of hookState.effectCleanups) cleanup?.();
  hookState.effectCleanups = [];
  const effects = hookState.pendingEffects.splice(0);
  for (const effect of effects) {
    hookState.effectCleanups.push(effect());
  }
}

function resetHooks() {
  for (const cleanup of hookState.effectCleanups) cleanup?.();
  hookState.active = false;
  hookState.states = [];
  hookState.cursor = 0;
  hookState.effectCleanups = [];
  hookState.pendingEffects = [];
}

function mountGuide(initialProps: HowToPlayGuideProps) {
  resetHooks();
  hookState.active = true;
  let currentProps = initialProps;

  const render = (nextProps?: HowToPlayGuideProps) => {
    if (nextProps) currentProps = nextProps;
    hookState.cursor = 0;
    const tree = HowToPlayGuide(currentProps);
    flushEffects();
    return tree;
  };

  const unmount = () => {
    resetHooks();
  };

  return { render, unmount };
}

function mountAppShell(initialProps: AppShellProps) {
  resetHooks();
  hookState.active = true;
  let currentProps = initialProps;

  const render = (nextProps?: AppShellProps) => {
    if (nextProps) currentProps = nextProps;
    hookState.cursor = 0;
    const tree = AppShell(currentProps);
    collect(tree);
    flushEffects();
    return tree;
  };

  const unmount = () => {
    resetHooks();
  };

  return { render, unmount };
}

describe("HowToPlayGuide content and SSR semantics (#526)", () => {
  test("renders nothing when closed", () => {
    expect(html(<HowToPlayGuide open={false} />)).toBe("");
  });

  test("renders accessible ARIA dialog, 5 tabs, and Daylight Shrine title when open", () => {
    const out = html(<HowToPlayGuide open onClose={() => {}} />);
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    expect(out).toContain('aria-labelledby="anc-guide-title"');
    expect(out).toContain('<h2 id="anc-guide-title">How to play</h2>');
    expect(out).toContain('role="tablist"');
    expect(out).toContain('role="tabpanel"');
    expect(out).toContain('aria-label="Close How to Play guide"');
    expect(out).toContain(">Day<");
    expect(out).toContain(">Fights<");
    expect(out).toContain(">Cards<");
    expect(out).toContain(">Creatures<");
    expect(out).toContain(">PvP<");
    // One button leads on: to the next tab, and out after the last one.
    expect(out).toContain(">Next</button>");
    expect(html(<HowToPlayGuide open defaultTab="pvp" onClose={() => {}} />)).toContain(">Got it</button>");
  });

  test("includes all 8 agreed Round #359 beginner tips how to read a card and the rules of PvP across the 5 tabs with zero em dashes", () => {
    const expectedTips = [
      "Do something real and tick it. You get XP and energy.",
      "Walking costs energy. It lasts until the end of the next day.",
      "Creatures hide in wild growth. Paths are safe.",
      "Lose, and you wake up at an entrance of the map.",
      "A fight that drags on ends in sudden death: everyone loses Health every round.",
      "What it costs in mana. Rest to get more.",
      "Red hits enemies, green helps your side. One dot is one of them, three are all.",
      "EX is the stronger version of a skill. Win against wild creatures to get there.",
      "Gems show how rare it is: one is common, two uncommon, three rare.",
      "A ? is a skill you have not seen yet.",
      "Beat it, then try to catch it. A try costs energy, and you get one.",
      "Take three of different classes. Each beats the next:",
      "Two parents make an egg. The baby takes after them.",
      "Both pay the wager, and the winner takes both. What you win ends with your day.",
      "Draft your team, then take turns. A missed pick is a loss, and so are too many missed turns in a row.",
      "In a tournament everyone meets once, without wagers. The top two play the final. Every match counts on your record.",
      "Level on points? The match between you decides, then knockouts minus losses, then a coin.",
      "Creatures are healed after a match. PvP gives no EX.",
    ];

    expect(GUIDE_TABS).toHaveLength(5);
    expect(GUIDE_TABS.flatMap((tab) => tab.tips)).toHaveLength(18);

    const renderedTabs = GUIDE_TABS.map((tab) => html(<HowToPlayGuide open activeTab={tab.id} onClose={() => {}} />));
    const allRenderedText = renderedTabs.map(stripTags).join(" ");

    for (const tip of expectedTips) {
      expect(allRenderedText).toContain(tip);
    }

    // Strict zero em-dash policy in all user-facing copy
    for (const markup of renderedTabs) {
      expect(markup).not.toContain("\u2014");
    }
  });

  test("shows the ? as a card on Cards, and which class beats which on Team", () => {
    const cardsHtml = html(<HowToPlayGuide open activeTab="cards" />);
    expect(cardsHtml).toContain('<span class="anc-guide__q">?</span>');

    const teamHtml = html(<HowToPlayGuide open activeTab="team" />);
    expect(CLASS_ADVANTAGE_CIRCLE).toEqual(["thalune", "emberoth", "briaroth", "gravorn", "zephyrn", "noctharn"]);
    for (const className of ["Thalune", "Emberoth", "Briaroth", "Gravorn", "Zephyrn", "Noctharn"]) {
      expect(teamHtml).toContain(className);
    }
  });

  test("the key names every symbol a card can have", () => {
    // No card shows `target`: the dots say it.
    expect(CARD_SYMBOLS.map(([kind]) => kind).sort()).toEqual(SKILL_METRIC_KINDS.filter((kind) => kind !== "target").sort());
    const cards = stripTags(html(<HowToPlayGuide open activeTab="cards" />));
    for (const [, words] of CARD_SYMBOLS) expect(cards).toContain(words);
  });

  test("tab helper functions cycle cleanly forward and backward", () => {
    expect(nextGuideTabId("daily")).toBe("combat");
    expect(nextGuideTabId("combat")).toBe("cards");
    expect(nextGuideTabId("cards")).toBe("team");
    expect(nextGuideTabId("team")).toBe("pvp");
    expect(nextGuideTabId("pvp")).toBe("daily");

    expect(prevGuideTabId("daily")).toBe("pvp");
    expect(prevGuideTabId("combat")).toBe("daily");
    expect(prevGuideTabId("team")).toBe("cards");
    expect(prevGuideTabId("cards")).toBe("combat");
    expect(prevGuideTabId("pvp")).toBe("team");

    expect(isGuideEscapeKey({ key: "Escape" })).toBe(true);
    expect(isGuideEscapeKey({ key: "Escape", defaultPrevented: true })).toBe(false);
    expect(isGuideEscapeKey({ key: "Enter" })).toBe(false);
  });
});

describe("HowToPlayGuide interactive behavior", () => {
  let fakeWindow: ReturnType<typeof createFakeWindow>;
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    fakeWindow = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWindow;
  });

  afterEach(() => {
    resetHooks();
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  test("switches tabs via tab click, the Next button, and arrow/Home/End keys", () => {
    const onTabChange = vi.fn();
    const { render, unmount } = mountGuide({ open: true, onClose: () => {}, onTabChange });

    let tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("daily");

    // Click second tab directly
    const tabs = findByRole(tree, "tab");
    expect(tabs).toHaveLength(5);
    (tabs[1].props as { onClick: () => void }).onClick();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("combat");
    expect(onTabChange).toHaveBeenLastCalledWith("combat");

    // ArrowRight moves to "cards"
    const preventDefault = vi.fn();
    (findByRole(tree, "tab")[1].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "ArrowRight",
      preventDefault,
    });
    expect(preventDefault).toHaveBeenCalledOnce();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("cards");

    // Home jumps back to "daily", End jumps to "pvp", ArrowLeft moves to "team"
    (findByRole(tree, "tab")[2].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "Home",
      preventDefault: vi.fn(),
    });
    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("daily");

    (findByRole(tree, "tab")[0].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "End",
      preventDefault: vi.fn(),
    });
    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("pvp");

    (findByRole(tree, "tab")[4].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "ArrowLeft",
      preventDefault: vi.fn(),
    });
    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("team");

    // Footer "Next" button advances to "pvp"
    const buttonsOnTeam = collect(tree).filter((el) => el.type === "button");
    const nextBtn = buttonsOnTeam.find((el) => (el.props as { children?: unknown }).children === "Next");
    expect(nextBtn).toBeDefined();
    (nextBtn!.props as { onClick: () => void }).onClick();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("pvp");

    unmount();
  });

  test("closes via Escape key, backdrop click, close button, and Got it button, and cleans up listeners", () => {
    const onClose = vi.fn();
    const { render, unmount } = mountGuide({ open: true, onClose });

    const tree = render();
    expect(fakeWindow.listenerCount()).toBe(1);

    // Non-Escape keys do not close
    fakeWindow.dispatchKeydown({ key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();

    // Escape closes and calls preventDefault
    const preventDefault = vi.fn();
    fakeWindow.dispatchKeydown({ key: "Escape", preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Clicking inside the dialog (target !== currentTarget) does not close
    const backdrop = findByClass(tree, "anc-guide-backdrop")[0];
    const backdropClick = (backdrop.props as { onClick: (e: { target: unknown; currentTarget: unknown }) => void }).onClick;
    backdropClick({ target: "dialog", currentTarget: "backdrop" });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Clicking directly on the backdrop closes
    backdropClick({ target: "backdrop", currentTarget: "backdrop" });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Clicking close X button closes
    const closeBtn = findByClass(tree, "anc-over__close")[0];
    (closeBtn.props as { onClick: () => void }).onClick();
    expect(onClose).toHaveBeenCalledTimes(3);

    // On the last tab "Got it" closes
    const lastTree = render({ open: true, onClose, activeTab: "pvp" });
    const gotItBtn = collect(lastTree).find(
      (el) => el.type === "button" && (el.props as { children?: unknown }).children === "Got it",
    );
    expect(gotItBtn).toBeDefined();
    (gotItBtn!.props as { onClick: () => void }).onClick();
    expect(onClose).toHaveBeenCalledTimes(4);

    // Closing removes window keydown listener
    render({ open: false, onClose });
    expect(fakeWindow.listenerCount()).toBe(0);

    unmount();
  });

  test("AppShell StatusBar Guide button opens and closes HowToPlayGuide cleanly", () => {
    const onGuideOpenChange = vi.fn();
    const { render, unmount } = mountAppShell({
      activeId: "tasks",
      status: { energy: 45, displayName: "Jasper" },
      onGuideOpenChange,
      children: "Quest Board",
    });

    let tree = render();
    expect(findByRole(tree, "dialog")).toHaveLength(0);

    const trigger = findByClass(tree, "anc-guide-btn")[0];
    expect((trigger.props as { "aria-label": string })["aria-label"]).toBe("How to Play guide");
    expect((trigger.props as { "aria-haspopup": string })["aria-haspopup"]).toBe("dialog");
    expect((trigger.props as { "aria-expanded": boolean })["aria-expanded"]).toBe(false);

    // Open guide from StatusBar trigger
    (trigger.props as { onClick: () => void }).onClick();
    tree = render();
    expect(onGuideOpenChange).toHaveBeenLastCalledWith(true);
    expect(findByRole(tree, "dialog")).toHaveLength(1);
    expect((findByClass(tree, "anc-guide-btn")[0].props as { "aria-expanded": boolean })["aria-expanded"]).toBe(true);

    // Close guide via Escape key on window
    fakeWindow.dispatchKeydown({ key: "Escape", preventDefault: vi.fn() });
    tree = render();
    expect(onGuideOpenChange).toHaveBeenLastCalledWith(false);
    expect(findByRole(tree, "dialog")).toHaveLength(0);
    expect((findByClass(tree, "anc-guide-btn")[0].props as { "aria-expanded": boolean })["aria-expanded"]).toBe(false);

    unmount();
  });

  test("StatusBar Guide button forwards onOpenGuide directly", () => {
    const onOpenGuide = vi.fn();
    const tree = StatusBar({ onOpenGuide, guideOpen: true });
    const trigger = findByClass(tree, "anc-guide-btn")[0];
    expect((trigger.props as { "aria-expanded": boolean })["aria-expanded"]).toBe(true);
    (trigger.props as { onClick: () => void }).onClick();
    expect(onOpenGuide).toHaveBeenCalledOnce();
  });
});

describe("HowToPlayGuide styles and ThemeStyles integration", () => {
  test("ThemeStyles injects howToPlayCss alongside kitCss", () => {
    const out = html(<ThemeStyles />);
    expect(out).toContain(".anc-guide-btn");
    expect(out).toContain(".anc-guide__panel");
    expect(out).toContain(".anc-guide__circle");
  });

  test("every CSS custom property referenced by howToPlayCss is a token or a role of the look", () => {
    const defined = new Set([...Object.keys(cssVariables()), ...Object.keys(lookVariables("cream"))]);
    const used = [...howToPlayCss.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) {
      expect(defined, name).toContain(name);
    }
  });

  test("stays inside the window, scrolls by itself when it is long, and its tabs are a finger high", () => {
    expect(howToPlayCss).toContain("max-height: calc(100dvh - 20px)");
    expect(howToPlayCss).toContain("overscroll-behavior: contain");
    expect(howToPlayCss).toContain("min-height: var(--anc-tap)");
  });
});
