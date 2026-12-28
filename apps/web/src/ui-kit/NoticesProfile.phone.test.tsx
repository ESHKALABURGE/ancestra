// Phone pass of the Notifications and Profile screens (#174, screens.md §3, §4 screens 3 and 11).
// The laptop pass (#124) styles these screens at every width, so each phone rule must out-rank the
// laptop rule it replaces, and the markup must still carry the classes the phone rules aim at.
import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { notificationsScreenCss } from "../screens/notificationsScreenStyles";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { profileScreenCss } from "../screens/profileScreenStyles";
import {
  ChallengeAlert,
  cssVariables,
  MIN_TAP_TARGET,
  NOTICES_PROFILE_PHONE_QUERY,
  NotificationsDrawer,
  noticesProfilePhoneCss,
  ProfilePanel,
  type NotificationView,
} from "./index";
import { PHONE_MAX_WIDTH, kitCss } from "./styles";
import { ThemeStyles, themeCss } from "./ThemeStyles";

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));
vi.mock("@convex-dev/auth/react", () => ({ useAuthActions: () => ({ signOut: vi.fn() }) }));

// ---------------------------------------------------------------------------------------------
// A small CSS reader: enough to list rules and compare selector strength (specificity).
// ---------------------------------------------------------------------------------------------

type Specificity = [number, number, number];
interface CssRule {
  selector: string;
  decls: Map<string, string>;
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Splits on `sep` only outside brackets and parentheses. */
function splitOutside(text: string, isSep: (ch: string) => boolean): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (depth === 0 && isSep(ch)) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseDecls(body: string): Map<string, string> {
  const decls = new Map<string, string>();
  for (const piece of body.split(";")) {
    const colon = piece.indexOf(":");
    if (colon < 0) continue;
    decls.set(piece.slice(0, colon).trim(), piece.slice(colon + 1).trim());
  }
  return decls;
}

/** Rules that apply on a phone: top level, plus `@media` blocks for phone width or a touch pointer. */
function phoneRules(css: string): CssRule[] {
  const text = stripComments(css);
  const rules: CssRule[] = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    let depth = 0;
    let close = open;
    for (; close < text.length; close += 1) {
      if (text[close] === "{") depth += 1;
      if (text[close] === "}" && --depth === 0) break;
    }
    const body = text.slice(open + 1, close);
    if (!prelude.startsWith("@")) {
      for (const selector of splitOutside(prelude, (ch) => ch === ",")) rules.push({ selector, decls: parseDecls(body) });
    } else if (prelude.includes(`max-width: ${PHONE_MAX_WIDTH}`) || prelude.includes("pointer: coarse")) {
      rules.push(...phoneRules(body));
    }
    i = close + 1;
  }
  return rules;
}

const add = (a: Specificity, b: Specificity): Specificity => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const compare = (a: Specificity, b: Specificity) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** CSS selector specificity, covering what these stylesheets use (`:is`, `:not`, attributes, pseudos). */
function specificity(selector: string): Specificity {
  let total: Specificity = [0, 0, 0];
  let rest = selector;
  for (;;) {
    const match = /:(is|not|where)\(/.exec(rest);
    if (!match) break;
    let depth = 0;
    let end = match.index + match[0].length - 1;
    for (; end < rest.length; end += 1) {
      if (rest[end] === "(") depth += 1;
      if (rest[end] === ")" && --depth === 0) break;
    }
    const args = splitOutside(rest.slice(match.index + match[0].length, end), (ch) => ch === ",");
    if (match[1] !== "where") total = add(total, args.map(specificity).sort(compare).at(-1) ?? [0, 0, 0]);
    rest = `${rest.slice(0, match.index)} ${rest.slice(end + 1)}`;
  }
  const count = (re: RegExp) => {
    const n = rest.match(re)?.length ?? 0;
    rest = rest.replace(re, " ");
    return n;
  };
  const attrs = count(/\[[^\]]*\]/g);
  const pseudoEls = count(/::[\w-]+/g);
  const pseudoClasses = count(/:[\w-]+/g);
  const ids = count(/#[\w-]+/g);
  const classes = count(/\.[\w-]+/g);
  const elements = rest.split(/[\s>+~]+/).filter((t) => /^[a-z][\w-]*$/i.test(t)).length;
  return add(total, [ids, attrs + pseudoClasses + classes, pseudoEls + elements]);
}

/** Class names (and a bare element name) of the last compound: what element the rule styles. */
function targetKeys(selector: string): Set<string> {
  const last = splitOutside(selector, (ch) => /[\s>+~]/.test(ch)).at(-1) ?? "";
  const keys = new Set([...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]));
  const element = /^[a-z][\w-]*/i.exec(last)?.[0];
  if (element) keys.add(element);
  return keys;
}

const STATEFUL = /:(hover|active|focus|focus-visible|focus-within|disabled)\b/;
const LONGHANDS: Record<string, readonly string[]> = {
  flex: ["flex-grow", "flex-shrink", "flex-basis"],
  gap: ["row-gap", "column-gap"],
};
const covers = (short: string, long: string) =>
  (["padding", "margin", "border", "inset"].includes(short) && long.startsWith(`${short}-`)) ||
  (LONGHANDS[short]?.includes(long) ?? false);
const clash = (a: string, b: string) => a === b || covers(a, b) || covers(b, a);
const shares = (a: Set<string>, b: Set<string>) => [...a].some((k) => b.has(k));

const PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;
const mine = phoneRules(noticesProfilePhoneCss);
const before = [...phoneRules(kitCss), ...phoneRules(notificationsScreenCss), ...phoneRules(profileScreenCss)];

// ---------------------------------------------------------------------------------------------

describe("phone stylesheet for Notifications and Profile", () => {
  test("is one phone-only block, so nothing in it reaches tablet or laptop", () => {
    expect(NOTICES_PROFILE_PHONE_QUERY).toBe(PHONE_QUERY);
    const css = stripComments(noticesProfilePhoneCss).trim();
    expect(css.startsWith(`${PHONE_QUERY} {`)).toBe(true);
    expect(css.endsWith("}")).toBe(true);
    expect(css.match(/@media/g)).toHaveLength(1);
    expect(mine.length).toBeGreaterThan(20);
  });

  test("is injected by ThemeStyles after the kit and guide styles", () => {
    expect(themeCss.indexOf(noticesProfilePhoneCss)).toBeGreaterThan(themeCss.indexOf(kitCss));
    expect(themeCss.endsWith(noticesProfilePhoneCss)).toBe(true);
    const out = renderToStaticMarkup(<ThemeStyles />);
    expect(out).toContain(".anc-profile > .anc-profile__head");
    expect(out).not.toContain("&gt;");
  });

  test("uses only colour, space and size tokens that tokens.ts defines", () => {
    const defined = new Set(Object.keys(cssVariables()));
    for (const [, name] of noticesProfilePhoneCss.matchAll(/var\((--[a-z0-9-]+)/g)) expect(defined, name).toContain(name);
  });

  test("every phone rule out-ranks each laptop or kit rule that sets the same thing on the same element", () => {
    const losses: string[] = [];
    for (const theirs of before) {
      if (STATEFUL.test(theirs.selector)) continue;
      const theirKeys = targetKeys(theirs.selector);
      for (const ours of mine) {
        const ourKeys = targetKeys(ours.selector);
        if (!shares(ourKeys, theirKeys)) continue;
        for (const prop of ours.decls.keys()) {
          for (const theirProp of theirs.decls.keys()) {
            if (!clash(prop, theirProp)) continue;
            // Some phone rule for this element and property must beat the older rule outright, never by load order.
            const winner = mine.some(
              (m) =>
                shares(targetKeys(m.selector), theirKeys) &&
                [...m.decls.keys()].some((p) => clash(p, theirProp)) &&
                compare(specificity(m.selector), specificity(theirs.selector)) > 0,
            );
            if (!winner) losses.push(`${ours.selector} { ${prop} } loses to ${theirs.selector} { ${theirProp} }`);
          }
        }
      }
    }
    expect(losses).toEqual([]);
  });

  test("the specificity reader agrees with the CSS rules it relies on", () => {
    expect(specificity(".a")).toEqual([0, 1, 0]);
    expect(specificity('.a[data-x="y.z"] .b')).toEqual([0, 3, 0]);
    expect(specificity(".a .b > dd")).toEqual([0, 2, 1]);
    expect(specificity(":is(.a > .b.c, .d) .e")).toEqual([0, 4, 0]);
    expect(specificity("button.a:hover::before")).toEqual([0, 2, 2]);
    expect(specificity(".a:not(:disabled)")).toEqual([0, 2, 0]);
  });
});

describe("phone Notifications drawer", () => {
  const css = (selector: string) => mine.find((r) => r.selector === selector)?.decls;

  test("is a bottom sheet whose parchment runs to the screen edge and clears the home bar", () => {
    expect(css(".anc-drawer-backdrop > .anc-drawer")?.get("padding-bottom")).toBe("0");
    expect(css(".anc-drawer > .anc-notifs")?.get("padding-bottom")).toBe("env(safe-area-inset-bottom, 0px)");
    expect(css(".anc-drawer .anc-notifs__list")?.get("overscroll-behavior")).toBe("contain");
  });

  test("close buttons are full 44px tap targets (the kit default is 36px)", () => {
    expect(MIN_TAP_TARGET).toBe(44);
    for (const sel of [".anc-notifs__actions .anc-modal__close", ".anc-challenge-alert__actions .anc-modal__close"]) {
      expect(css(sel)?.get("min-width"), sel).toBe("var(--anc-tap)");
      expect(css(sel)?.get("min-height"), sel).toBe("var(--anc-tap)");
      expect(css(sel)?.get("touch-action"), sel).toBe("manipulation");
    }
    const out = renderToStaticMarkup(<ChallengeAlert who="Justin" onDismiss={() => {}} />);
    expect(out).toMatch(/class="anc-challenge-alert__actions"><button type="button" class="anc-modal__close"/);
  });

  test("rows answer taps at once and the buttons stay right-aligned when the header wraps", () => {
    expect(css("button.anc-notif__button")?.get("touch-action")).toBe("manipulation");
    expect(css(".anc-notifs__actions")?.get("margin-left")).toBe("auto");
  });

  const ITEMS: NotificationView[] = [
    { id: "1", kind: "objection", who: "Kristian", task: "Run 5km", text: "No photo", at: 1_000, unread: true },
    { id: "2", kind: "reply", who: "Justin", task: "Golf", text: "It was raining", at: 500, unread: false },
  ];

  test("drawer markup matches the selectors the phone rules aim at", () => {
    const out = renderToStaticMarkup(
      <NotificationsDrawer open onClose={() => {}} onMarkAllRead={() => {}} className="anc-notifs--drawer" items={ITEMS} />,
    );
    expect(out).toMatch(
      /^<div class="anc-drawer-backdrop" role="presentation"><div class="anc-drawer" role="dialog"[^>]*><section class="anc-notifs anc-notifs--drawer"/,
    );
    expect(out).toContain('<li class="anc-notif anc-notif--unread anc-notif--objection"><div class="anc-notif__button">');
    expect(out).toMatch(/class="anc-notifs__actions">.*<button type="button" class="anc-modal__close" aria-label="Close notifications"/);
  });
});

describe("phone Notifications screen", () => {
  test("Open Feed and Back to Tasks share a row under the counts", () => {
    const css = (selector: string) => mine.find((r) => r.selector === selector)?.decls;
    expect(css(".anc-notifs-page .anc-notifs-banner__pills")?.get("flex")).toBe("1 1 100%");
    expect(css(".anc-notifs-page .anc-notifs-banner__controls > .anc-button")?.get("flex")).toBe("1 1 0");
    const out = renderToStaticMarkup(
      <NotificationsScreen items={[]} onOpenFeed={() => {}} onBack={() => {}} onMarkAllRead={() => {}} />,
    );
    expect(out).toMatch(/^<div class="anc-notifs-page"/);
    expect(out).toMatch(
      /class="anc-notifs-banner__controls"><span class="anc-notifs-banner__pills">.*?<\/span><button type="button" class="anc-button[^"]*">Open Feed<\/button><button type="button" class="anc-button[^"]*">Back to Tasks<\/button>/,
    );
    expect(out).toMatch(/<\/section><section class="anc-notifs anc-notifs--screen"/);
  });
});

describe("phone Profile", () => {
  test("record tiles may shrink and long numbers wrap instead of spilling out of three columns", () => {
    const tile = mine.find((r) => r.selector === ".anc-profile__stats > .anc-profile__stat")?.decls;
    const value = mine.find((r) => r.selector === ".anc-profile__stats > .anc-profile__stat > dd")?.decls;
    expect(tile?.get("min-width")).toBe("0");
    expect(value?.get("overflow-wrap")).toBe("anywhere");
  });

  test("ProfilePanel markup matches the phone selectors, and Sign out spans the row", () => {
    const out = renderToStaticMarkup(
      <ProfilePanel
        onSignOut={() => {}}
        profile={{ displayName: "Jasper", isOwn: true, levels: { totalLevel: 5, skills: [] }, disputed: null, wins: 12345 }}
      />,
    );
    expect(out).toMatch(/<header class="anc-profile__head"><span class="anc-profile__avatar"/);
    expect(out).toMatch(/<div class="anc-profile__who"><h2 class="anc-profile__name">/);
    expect(out).toMatch(/<dl class="anc-profile__stats"><div class="anc-profile__stat"><dt>Wins<\/dt><dd>12345<\/dd>/);
    expect(out).toMatch(/<div class="anc-profile__actions"><button type="button" class="anc-button/);
  });

  beforeEach(() => {
    const answers: Record<string, unknown> = {
      "players:me": { displayName: "Jasper", day: "2026-12-28", totalLevel: 12 },
      "tasks:list": { lifeSkills: [], tasks: [] },
      "record:mine": null,
      "disputed:mine": null,
      "errors:latest": null,
    };
    vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
      if (args === "skip") return undefined;
      const name = getFunctionName(question);
      if (!(name in answers)) throw new Error(`Unexpected query in NoticesProfile.phone.test.tsx: ${name}`);
      return answers[name];
    }) as unknown as typeof useQuery);
  });

  test("Profile screen markup matches the phone selectors for passport, crests, plaque and Sign out", () => {
    const out = renderToStaticMarkup(<ProfileScreen onBack={() => {}} />);
    expect(out).toMatch(/^<div class="anc-profile-shell" data-profile-theme="daylight-shrine">/);
    expect(out).toContain('<h2 class="anc-profile-passport__title">');
    expect(out).toContain('<div class="anc-profile-passport__meta">');
    expect(out).toMatch(/<div class="anc-profile-crests[^"]*"><div class="anc-profile-crest /);
    expect(out).toMatch(
      /<div class="anc-profile-crest anc-profile-crest--level"><span class="anc-profile-crest__icon"[^>]*>.*?<\/span><div class="anc-profile-crest__body">.*?<span class="anc-profile-crest__value">12<\/span>/,
    );
    expect(out).toMatch(/<div class="anc-profile[^"]*"[^>]*><header class="anc-profile__head">/);
    expect(out).toMatch(/<div class="anc-profile-gate"><p class="anc-profile-gate__copy">.*?<\/p><button type="button" class="anc-button[^"]*">Sign out<\/button>/);
  });
});
