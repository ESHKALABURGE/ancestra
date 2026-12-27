import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  Badge,
  Button,
  Card,
  DEFAULT_DESTINATION,
  NavBar,
  PageFrame,
  PRIMARY_DESTINATIONS,
  StatBar,
  ThemeStyles,
  fillPercent,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

describe("ThemeStyles", () => {
  test("injects the kit stylesheet unescaped", () => {
    const out = html(<ThemeStyles />);
    expect(out.startsWith("<style")).toBe(true);
    expect(out).toContain(kitCss.trim().slice(0, 40));
    expect(out).not.toContain("&gt;");
  });
});

describe("Button", () => {
  test("defaults to a secondary non-submitting button", () => {
    expect(html(<Button>Go</Button>)).toBe('<button type="button" class="anc-button anc-button--secondary">Go</button>');
  });

  test("applies variant, size, full width and extra classes", () => {
    const out = html(
      <Button variant="primary" size="small" fullWidth className="extra">
        Tick
      </Button>,
    );
    expect(out).toContain('class="anc-button anc-button--primary anc-button--small anc-button--full extra"');
  });

  test("passes through disabled, submit type and aria attributes", () => {
    const out = html(
      <Button type="submit" disabled aria-label="Confirm">
        OK
      </Button>,
    );
    expect(out).toContain('type="submit"');
    expect(out).toContain('disabled=""');
    expect(out).toContain('aria-label="Confirm"');
  });

  test("forwards the click handler", () => {
    const onClick = vi.fn();
    const el = Button({ onClick, children: "Go" });
    expect(isValidElement(el)).toBe(true);
    (el.props as { onClick: () => void }).onClick();
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("Badge", () => {
  test("defaults to neutral", () => {
    expect(html(<Badge>3</Badge>)).toBe('<span class="anc-badge anc-badge--neutral">3</span>');
  });

  test.each(["energy", "level", "success", "danger", "info", "locked", "ex"] as const)("tone %s", (tone) => {
    expect(html(<Badge tone={tone}>x</Badge>)).toContain(`anc-badge--${tone}`);
  });
});

describe("Card", () => {
  test("untitled card is a plain section", () => {
    expect(html(<Card>Body</Card>)).toBe('<section class="anc-card">Body</section>');
  });

  test("titled card is labelled by its heading", () => {
    const out = html(<Card title="Today">Body</Card>);
    const id = /<h2 id="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`aria-labelledby="${id}"`);
    expect(out).toContain(">Today</h2>");
  });

  test("tone adds a modifier class", () => {
    expect(html(<Card tone="stone">x</Card>)).toContain('class="anc-card anc-card--stone"');
    expect(html(<Card tone="highlight">x</Card>)).toContain("anc-card--highlight");
  });
});

describe("StatBar", () => {
  test("fillPercent clamps and guards bad input", () => {
    expect(fillPercent(50, 200)).toBe(25);
    expect(fillPercent(300, 200)).toBe(100);
    expect(fillPercent(-5, 200)).toBe(0);
    expect(fillPercent(5, 0)).toBe(0);
    expect(fillPercent(Number.NaN, 10)).toBe(0);
    expect(fillPercent(5, Number.POSITIVE_INFINITY)).toBe(0);
  });

  test("renders an accessible progress bar", () => {
    const out = html(<StatBar label="Running XP" value={30} max={120} tone="xp" />);
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-label="Running XP"');
    expect(out).toContain('aria-valuemin="0"');
    expect(out).toContain('aria-valuemax="120"');
    expect(out).toContain('aria-valuenow="30"');
    expect(out).toContain("width:25%");
    expect(out).toContain("anc-stat--xp");
    expect(out).toContain('<span class="anc-stat__numbers">30 / 120</span>');
  });

  test("clamps aria-valuenow to the range when over max", () => {
    const out = html(<StatBar label="Energy" value={150} max={100} tone="energy" />);
    expect(out).toContain('aria-valuenow="100"');
    expect(out).toContain("width:100%");
  });

  test("can hide the numbers and take an explicit aria label", () => {
    const out = html(<StatBar label={<b>HP</b>} ariaLabel="Health" value={1} max={2} showNumbers={false} />);
    expect(out).toContain('aria-label="Health"');
    expect(out).not.toContain("anc-stat__numbers");
  });
});

describe("NavBar", () => {
  test("lists the five destinations in dock order, Tasks first", () => {
    expect(PRIMARY_DESTINATIONS.map((d) => d.label)).toEqual(["Tasks", "Feed", "World", "Team", "PvP"]);
    expect(DEFAULT_DESTINATION).toBe("tasks");
  });

  test("marks only the active destination", () => {
    const out = html(<NavBar activeId="world" />);
    expect(out).toContain('<nav aria-label="Primary">');
    expect(out.match(/aria-current="page"/g)).toHaveLength(1);
    expect(out).toMatch(/aria-current="page"[^>]*><span>World<\/span>/);
  });

  test("hides icons from screen readers", () => {
    const out = html(<NavBar items={[{ id: "a", label: "A", icon: "*" }]} activeId="a" />);
    expect(out).toContain('<span class="anc-nav__icon" aria-hidden="true">*</span>');
  });

  test("calls onSelect with the destination id", () => {
    const onSelect = vi.fn();
    const nav = NavBar({ activeId: "tasks", onSelect });
    const ul = (nav.props as { children: ReactElement }).children;
    const items = (ul.props as { children: ReactElement[] }).children;
    const feedButton = (items[1].props as { children: ReactElement }).children;
    (feedButton.props as { onClick: () => void }).onClick();
    expect(onSelect).toHaveBeenCalledWith("feed");
  });
});

describe("PageFrame", () => {
  test("renders header, status, nav and main in order", () => {
    const out = html(
      <PageFrame title="Tasks" status={<Badge tone="energy">40</Badge>} nav={<NavBar activeId="tasks" />}>
        Body
      </PageFrame>,
    );
    expect(out).toContain('<h1 class="anc-frame__title">Tasks</h1>');
    expect(out).toContain('<div class="anc-frame__status">');
    const header = out.indexOf("<header");
    const nav = out.indexOf("<nav");
    const main = out.indexOf("<main");
    expect(header).toBeGreaterThanOrEqual(0);
    expect(nav).toBeGreaterThan(header);
    expect(main).toBeGreaterThan(nav);
    expect(out).toContain('<main class="anc-frame__main">Body</main>');
  });

  test("focus mode hides navigation", () => {
    const out = html(
      <PageFrame title="Battle" nav={<NavBar activeId="world" />} focusMode>
        Fight
      </PageFrame>,
    );
    expect(out).toContain("anc-frame--focus");
    expect(out).not.toContain("<nav");
  });

  test("omits empty status and nav wrappers", () => {
    const out = html(<PageFrame title="Profile" />);
    expect(out).not.toContain("anc-frame__status");
    expect(out).not.toContain("anc-frame__nav");
  });
});
