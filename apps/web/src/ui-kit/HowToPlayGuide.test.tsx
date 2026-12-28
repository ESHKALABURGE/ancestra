import { isValidElement, type ReactElement } from "react";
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
    useEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookState.active) return actual.useEffect(effect, deps);
      hookState.pendingEffects.push(effect);
    },
  };
});

import {
  AppShell,
  CLASS_ADVANTAGE_CIRCLE,
  DAILY_LOOP_STEPS,
  GUIDE_TABS,
  HowToPlayGuide,
  StatusBar,
  ThemeStyles,
  breakpoints,
  cssVariables,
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

  test("renders accessible ARIA dialog, 3 tabs, and Daylight Shrine title when open", () => {
    const out = html(<HowToPlayGuide open onClose={() => {}} />);
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    expect(out).toContain('aria-labelledby="anc-guide-title"');
    expect(out).toContain('aria-describedby="anc-guide-subtitle"');
    expect(out).toContain("Traveler&#x27;s Field Guide");
    expect(out).toContain("How to Play Ancestra");
    expect(out).toContain('role="tablist"');
    expect(out).toContain('role="tabpanel"');
    expect(out).toContain('aria-label="Close How to Play guide"');
    expect(out).toContain("Daily Loop");
    expect(out).toContain("Exploring &amp; Combat");
    expect(out).toContain("Catching &amp; Breeding");
    expect(out).toContain("Page 1 of 3");
  });

  test("includes all 8 agreed Round #359 beginner tips across the 3 tabs with zero em dashes", () => {
    const expectedTips = [
      "Do something real, then tick it to earn XP and Energy.",
      "Energy lets you walk and explore, and resets to zero every day, so spend it.",
      "Almost any step can trigger a wild fight: wild growth starts more fights, and safe paths start none.",
      "Skills cost mana, and strong ones cost more. A creature gains 2 mana each turn. Rest gives 2 more.",
      "A ? card is a skill you have not discovered yet. It reveals once you see it used or own a creature with it.",
      "After a win, try to catch what you beat (one roll each; optional energy boosts raise your odds, though it can still escape).",
      "Bring up to three creatures and mix your classes around the class advantage circle.",
      "Pick two parents to breed: the baby inherits five skills from them.",
    ];

    expect(GUIDE_TABS).toHaveLength(3);
    expect(GUIDE_TABS.flatMap((tab) => tab.tips)).toHaveLength(8);

    const renderedTabs = GUIDE_TABS.map((tab) => html(<HowToPlayGuide open activeTab={tab.id} onClose={() => {}} />));
    const allRenderedText = renderedTabs.map(stripTags).join(" ");

    for (const tip of expectedTips) {
      expect(allRenderedText).toContain(tip);
    }

    // Strict zero em-dash policy in all user-facing copy
    for (const markup of renderedTabs) {
      expect(markup).not.toContain("\u2014");
    }
    for (const step of DAILY_LOOP_STEPS) {
      expect(step).not.toContain("\u2014");
    }
  });

  test("renders the daily loop overview on Daily Loop, mystery ? badge on Combat, and Class Advantage Circle on Team", () => {
    const dailyHtml = html(<HowToPlayGuide open activeTab="daily" />);
    const dailyText = stripTags(dailyHtml);
    expect(dailyHtml).toContain("anc-guide__loop");
    for (const step of DAILY_LOOP_STEPS) {
      expect(dailyText).toContain(step);
    }

    const combatHtml = html(<HowToPlayGuide open activeTab="combat" />);
    expect(combatHtml).toContain("anc-guide__tip--mystery");
    expect(combatHtml).toContain('<span class="anc-guide-q-chip">?</span>');

    const teamHtml = html(<HowToPlayGuide open activeTab="team" />);
    expect(teamHtml).toContain("anc-guide__circle");
    expect(CLASS_ADVANTAGE_CIRCLE).toEqual(["thalune", "emberoth", "briaroth", "gravorn", "zephyrn", "noctharn"]);
    for (const className of ["Thalune", "Emberoth", "Briaroth", "Gravorn", "Zephyrn", "Noctharn"]) {
      expect(teamHtml).toContain(className);
    }
  });

  test("tab helper functions cycle cleanly forward and backward", () => {
    expect(nextGuideTabId("daily")).toBe("combat");
    expect(nextGuideTabId("combat")).toBe("team");
    expect(nextGuideTabId("team")).toBe("daily");

    expect(prevGuideTabId("daily")).toBe("team");
    expect(prevGuideTabId("combat")).toBe("daily");
    expect(prevGuideTabId("team")).toBe("combat");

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

  test("switches tabs via tab click, Next/Back buttons, and arrow/Home/End keys", () => {
    const onTabChange = vi.fn();
    const { render, unmount } = mountGuide({ open: true, onClose: () => {}, onTabChange });

    let tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("daily");

    // Click second tab directly
    const tabs = findByRole(tree, "tab");
    expect(tabs).toHaveLength(3);
    (tabs[1].props as { onClick: () => void }).onClick();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("combat");
    expect(onTabChange).toHaveBeenLastCalledWith("combat");

    // ArrowRight moves to "team"
    const preventDefault = vi.fn();
    (findByRole(tree, "tab")[1].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "ArrowRight",
      preventDefault,
    });
    expect(preventDefault).toHaveBeenCalledOnce();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("team");

    // Home jumps back to "daily", End jumps to "team", ArrowLeft moves to "combat"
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
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("team");

    (findByRole(tree, "tab")[2].props as { onKeyDown: (e: { key: string; preventDefault: () => void }) => void }).onKeyDown({
      key: "ArrowLeft",
      preventDefault: vi.fn(),
    });
    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("combat");

    // Footer "Next" button advances to "team", then "Back" returns to "combat"
    const buttonsOnCombat = collect(tree).filter((el) => el.type === "button");
    const nextBtn = buttonsOnCombat.find((el) => (el.props as { children?: unknown }).children === "Next");
    expect(nextBtn).toBeDefined();
    (nextBtn!.props as { onClick: () => void }).onClick();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("team");

    const buttonsOnTeam = collect(tree).filter((el) => el.type === "button");
    const backBtn = buttonsOnTeam.find((el) => (el.props as { children?: unknown }).children === "Back");
    expect(backBtn).toBeDefined();
    (backBtn!.props as { onClick: () => void }).onClick();

    tree = render();
    expect((findByRole(tree, "dialog")[0].props as { "data-active-tab": string })["data-active-tab"]).toBe("combat");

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
    const closeBtn = findByClass(tree, "anc-guide__close")[0];
    (closeBtn.props as { onClick: () => void }).onClick();
    expect(onClose).toHaveBeenCalledTimes(3);

    // Clicking footer "Got it" button closes
    const gotItBtn = collect(tree).find(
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
      status: { energy: 45, totalLevel: 8, displayName: "Jasper" },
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
    expect(out).toContain(".anc-guide-backdrop");
    expect(out).toContain(".anc-guide__circle");
  });

  test("every CSS custom property referenced by howToPlayCss is defined in tokens.ts", () => {
    const defined = new Set(Object.keys(cssVariables()));
    const used = [...howToPlayCss.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) {
      expect(defined, name).toContain(name);
    }
  });

  test("includes zero-scroll viewport guards, 44px tap targets, tablet breakpoint, and reduced motion", () => {
    expect(howToPlayCss).toContain("max-height: calc(100dvh - 20px)");
    expect(howToPlayCss).toContain("overscroll-behavior: contain");
    expect(howToPlayCss).toContain("min-height: var(--anc-tap)");
    expect(howToPlayCss).toContain(`@media (min-width: ${breakpoints.tablet}px)`);
    expect(howToPlayCss).toContain("prefers-reduced-motion: reduce");
  });
});
