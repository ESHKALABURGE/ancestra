import { isValidElement, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AppShellProps, SidebarKeyEventLike } from "./AppShell";

// Minimal deterministic React hook runtime for testing AppShell's stateful sidebar toggle & keydown effect in Node.
const hookState: {
  states: unknown[];
  cursor: number;
  effectCleanups: Array<(() => void) | void>;
  pendingEffects: Array<() => (() => void) | void>;
} = {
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
    useCallback<T extends (...args: never[]) => unknown>(fn: T) {
      return fn;
    },
    useEffect(effect: () => (() => void) | void) {
      hookState.pendingEffects.push(effect);
    },
  };
});

import { AppShell, isSidebarToggleShortcut } from "./AppShell";

type KeydownListener = (event: SidebarKeyEventLike) => void;

function createFakeWindow() {
  const listeners = new Set<KeydownListener>();
  return {
    addEventListener(type: string, listener: KeydownListener) {
      if (type === "keydown") listeners.add(listener);
    },
    removeEventListener(type: string, listener: KeydownListener) {
      if (type === "keydown") listeners.delete(listener);
    },
    dispatchKeydown(event: SidebarKeyEventLike) {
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
  hookState.states = [];
  hookState.cursor = 0;
  hookState.effectCleanups = [];
  hookState.pendingEffects = [];
}

function mountAppShell(initialProps: AppShellProps) {
  resetHooks();
  let currentProps = initialProps;

  const render = (nextProps?: AppShellProps) => {
    if (nextProps) currentProps = nextProps;
    hookState.cursor = 0;
    const tree = AppShell(currentProps);
    flushEffects();
    return tree;
  };

  const unmount = () => {
    resetHooks();
  };

  return { render, unmount };
}

describe("AppShell collapsible desktop sidebar & fullBleed", () => {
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

  test("clicking the sidebar toggle button collapses and expands the desktop sidebar", () => {
    const onCollapsedChange = vi.fn();
    const { render, unmount } = mountAppShell({
      activeId: "tasks",
      onSidebarCollapsedChange: onCollapsedChange,
      children: "Tasks body",
    });

    let tree = render();
    let frame = findByClass(tree, "anc-frame")[0];
    expect((frame.props as { className: string }).className).not.toContain("anc-frame--sidebar-collapsed");
    expect(findByClass(tree, "anc-sidebar-expand")).toHaveLength(0);

    const hideBtn = findByClass(tree, "anc-sidebar-toggle")[0];
    expect((hideBtn.props as { "aria-expanded": boolean })["aria-expanded"]).toBe(true);
    expect((hideBtn.props as { title: string }).title).toBe("Toggle sidebar (B)");

    // Click "Hide menu" to collapse
    (hideBtn.props as { onClick: () => void }).onClick();
    tree = render();
    frame = findByClass(tree, "anc-frame")[0];
    expect((frame.props as { className: string }).className).toContain("anc-frame--sidebar-collapsed");
    expect((frame.props as { "data-sidebar-collapsed": string })["data-sidebar-collapsed"]).toBe("true");
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);

    // Floating mini expand button appears; click it to expand back
    const expandBtn = findByClass(tree, "anc-sidebar-expand")[0];
    expect((expandBtn.props as { "aria-expanded": boolean })["aria-expanded"]).toBe(false);
    expect((expandBtn.props as { "aria-label": string })["aria-label"]).toBe("Show menu");
    (expandBtn.props as { onClick: () => void }).onClick();

    tree = render();
    frame = findByClass(tree, "anc-frame")[0];
    expect((frame.props as { className: string }).className).not.toContain("anc-frame--sidebar-collapsed");
    expect(findByClass(tree, "anc-sidebar-expand")).toHaveLength(0);
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);

    unmount();
  });

  test("pressing b, B, or [ toggles the sidebar, and does NOT fire inside editable fields or with modifiers", () => {
    const { render, unmount } = mountAppShell({ activeId: "world", fullBleed: true, children: "Map" });
    let tree = render();

    expect(fakeWindow.listenerCount()).toBe(1);
    expect((findByClass(tree, "anc-frame")[0].props as { className: string }).className).toContain(
      "anc-frame--full-bleed",
    );

    // Press `b` outside any input -> collapses
    const preventDefault = vi.fn();
    fakeWindow.dispatchKeydown({ key: "b", preventDefault, target: { tagName: "BODY" } });
    tree = render();
    expect(preventDefault).toHaveBeenCalledOnce();
    expect((findByClass(tree, "anc-frame")[0].props as { className: string }).className).toContain(
      "anc-frame--sidebar-collapsed",
    );

    // Pressing `b` inside <input>, <textarea>, <select>, or contentEditable does NOT toggle
    fakeWindow.dispatchKeydown({ key: "b", target: { tagName: "INPUT" } });
    fakeWindow.dispatchKeydown({ key: "B", target: { tagName: "TEXTAREA" } });
    fakeWindow.dispatchKeydown({ key: "[", target: { tagName: "SELECT" } });
    fakeWindow.dispatchKeydown({ key: "b", target: { tagName: "DIV", isContentEditable: true } });
    fakeWindow.dispatchKeydown({ key: "b", target: { tagName: "SPAN", closest: () => ({}) } });
    // Modifier keys do NOT toggle
    fakeWindow.dispatchKeydown({ key: "b", ctrlKey: true, target: { tagName: "BODY" } });
    fakeWindow.dispatchKeydown({ key: "b", metaKey: true, target: { tagName: "BODY" } });
    fakeWindow.dispatchKeydown({ key: "b", altKey: true, target: { tagName: "BODY" } });

    tree = render();
    expect((findByClass(tree, "anc-frame")[0].props as { className: string }).className).toContain(
      "anc-frame--sidebar-collapsed",
    );

    // Press `B` outside inputs -> expands back
    fakeWindow.dispatchKeydown({ key: "B", target: { tagName: "DIV" } });
    tree = render();
    expect((findByClass(tree, "anc-frame")[0].props as { className: string }).className).not.toContain(
      "anc-frame--sidebar-collapsed",
    );

    // Press `[` outside inputs -> collapses again
    fakeWindow.dispatchKeydown({ key: "[", target: { tagName: "MAIN" } });
    tree = render();
    expect((findByClass(tree, "anc-frame")[0].props as { className: string }).className).toContain(
      "anc-frame--sidebar-collapsed",
    );

    // Unmount cleans up the keydown listener
    unmount();
    expect(fakeWindow.listenerCount()).toBe(0);
  });

  test("focusMode does not bind sidebar shortcut and hides navigation", () => {
    const { render, unmount } = mountAppShell({ activeId: "world", focusMode: true, children: "Battle" });
    const tree = render();
    expect(fakeWindow.listenerCount()).toBe(0);
    expect(findByClass(tree, "anc-sidebar-toggle")).toHaveLength(0);
    expect(findByClass(tree, "anc-sidebar-expand")).toHaveLength(0);
    unmount();
  });

  test("isSidebarToggleShortcut handles repeat, defaultPrevented, and contenteditable attribute", () => {
    expect(isSidebarToggleShortcut({ key: "b" })).toBe(true);
    expect(isSidebarToggleShortcut({ key: "B" })).toBe(true);
    expect(isSidebarToggleShortcut({ key: "[" })).toBe(true);
    expect(isSidebarToggleShortcut({ key: "x" })).toBe(false);
    expect(isSidebarToggleShortcut({ key: "b", repeat: true })).toBe(false);
    expect(isSidebarToggleShortcut({ key: "b", defaultPrevented: true })).toBe(false);
    expect(isSidebarToggleShortcut({ key: "b", target: { getAttribute: () => "true" } })).toBe(false);
    expect(isSidebarToggleShortcut({ key: "b", target: { getAttribute: () => "false" } })).toBe(true);
  });
});
