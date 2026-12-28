import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  ERROR_GLYPH_GRID,
  ERROR_GLYPH_ROWS,
  ERROR_PAGE_TEXT,
  ErrorPage,
  ErrorPageView,
  copyErrorDetails,
  errorDetailsText,
  glyphRowsFor,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

const SECRET_REASON = "TypeError: cannot read 'hp' of undefined";
const SECRET_DETAILS = "at battle.ts:42\nuserId=abc123";

describe("ErrorPage — player version (#510)", () => {
  test("says something went wrong and that we'll get back to them", () => {
    const out = html(<ErrorPage audience="player" />);
    expect(out).toContain('data-audience="player"');
    expect(out).toContain(ERROR_PAGE_TEXT.player.title);
    expect(out).toContain("get back to you");
    expect(out).toContain("<h1");
  });

  test("never shows the reason, the details or a copy button, even when given them", () => {
    const out = html(<ErrorPage audience="player" reason={SECRET_REASON} details={SECRET_DETAILS} />);
    expect(out).not.toContain("TypeError");
    expect(out).not.toContain("battle.ts");
    expect(out).not.toContain("abc123");
    expect(out).not.toContain(ERROR_PAGE_TEXT.testing.copy);
    expect(out).not.toContain("<textarea");
    expect(out).not.toContain('role="status"');
  });

  test("does not leak testing details even when the view is forced into the failed-copy state", () => {
    const out = html(<ErrorPageView audience="player" reason={SECRET_REASON} details={SECRET_DETAILS} copyState="failed" />);
    expect(out).not.toContain("battle.ts");
    expect(out).not.toContain("<textarea");
  });

  test("has no action row unless a reload handler is given", () => {
    expect(html(<ErrorPage audience="player" />)).not.toContain("anc-error-panel__actions");
    const withReload = html(<ErrorPage audience="player" onReload={() => {}} />);
    expect(withReload).toContain(ERROR_PAGE_TEXT.reload);
    expect(withReload).toContain("anc-button--primary");
  });
});

describe("ErrorPage — testing version (#510)", () => {
  test("shows the short reason and a Copy details button", () => {
    const out = html(<ErrorPage audience="testing" reason={SECRET_REASON} details={SECRET_DETAILS} />);
    expect(out).toContain('data-audience="testing"');
    expect(out).toContain(ERROR_PAGE_TEXT.testing.title);
    expect(out).toContain(ERROR_PAGE_TEXT.testing.reasonLabel);
    expect(out).toContain("TypeError: cannot read &#x27;hp&#x27; of undefined");
    expect(out).toContain(ERROR_PAGE_TEXT.testing.copy);
    expect(out).toContain('data-copy-state="idle"');
    expect(out).toContain('role="status"');
    // Full details stay off-screen until copying fails.
    expect(out).not.toContain("battle.ts");
  });

  test("falls back to a plain line when no reason is given", () => {
    const out = html(<ErrorPage audience="testing" reason="   " />);
    expect(out).toContain(ERROR_PAGE_TEXT.testing.noReason);
  });

  test("copy button is the primary action and reload sits beside it as secondary", () => {
    const out = html(<ErrorPage audience="testing" reason="x" onReload={() => {}} />);
    const copyAt = out.indexOf(ERROR_PAGE_TEXT.testing.copy);
    const reloadAt = out.indexOf(ERROR_PAGE_TEXT.reload);
    expect(copyAt).toBeGreaterThan(-1);
    expect(reloadAt).toBeGreaterThan(copyAt);
    expect(out).toContain("anc-button--secondary");
  });

  test("copied state relabels the button and announces it", () => {
    const out = html(<ErrorPageView audience="testing" reason="x" copyState="copied" />);
    expect(out).toContain('data-copy-state="copied"');
    expect(out).toContain(`>${ERROR_PAGE_TEXT.testing.copied}</button>`);
    expect(out).toContain(ERROR_PAGE_TEXT.testing.copiedStatus);
  });

  test("failed copy shows the full details in a read-only box to copy by hand", () => {
    const out = html(<ErrorPageView audience="testing" reason="short" details={SECRET_DETAILS} copyState="failed" />);
    expect(out).toContain(ERROR_PAGE_TEXT.testing.failedStatus.replace("'", "&#x27;"));
    expect(out).toContain("<textarea");
    expect(out).toContain("readOnly");
    expect(out).toContain(`aria-label="${ERROR_PAGE_TEXT.testing.detailsLabel}"`);
    expect(out).toContain("battle.ts:42");
  });
});

describe("errorDetailsText", () => {
  test("prefers full details, then the reason, then the plain fallback", () => {
    expect(errorDetailsText("short", "full")).toBe("full");
    expect(errorDetailsText("short", "  ")).toBe("short");
    expect(errorDetailsText(undefined, undefined)).toBe(ERROR_PAGE_TEXT.testing.noReason);
  });
});

describe("copyErrorDetails", () => {
  test("writes the text and reports copied", async () => {
    const writeText = vi.fn(async () => {});
    await expect(copyErrorDetails("hello", { writeText })).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("hello");
  });

  test("reports failed when the clipboard refuses", async () => {
    const writeText = vi.fn(async () => {
      throw new Error("NotAllowedError");
    });
    await expect(copyErrorDetails("hello", { writeText })).resolves.toBe("failed");
  });

  test("reports failed when there is no clipboard at all", async () => {
    await expect(copyErrorDetails("hello", undefined)).resolves.toBe("failed");
  });
});

describe("ErrorPage look (D-82, D-83)", () => {
  test("glyph is a clean 16×16 pixel grid using only known tones", () => {
    expect(ERROR_GLYPH_ROWS).toHaveLength(ERROR_GLYPH_GRID);
    for (const row of ERROR_GLYPH_ROWS) {
      expect(row).toHaveLength(ERROR_GLYPH_GRID);
      expect(row).toMatch(/^[.osgcd]+$/);
    }
  });

  test("glyphRowsFor isolates one tone", () => {
    expect(glyphRowsFor(["oso."], "s")).toEqual([".#.."]);
  });

  test("glyph renders crisp and hidden from screen readers", () => {
    const out = html(<ErrorPage audience="player" />);
    expect(out).toContain('shape-rendering="crispEdges"');
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain('viewBox="0 0 16 16"');
    expect(out).toContain('width="64"');
  });

  test("can bring its own stylesheet when caught above ThemeStyles", () => {
    expect(html(<ErrorPage audience="player" />)).not.toContain("data-ancestra-ui-kit");
    expect(html(<ErrorPage audience="player" includeThemeStyles />)).toContain("data-ancestra-ui-kit");
  });

  test("stylesheet covers the page, pixel rendering and the phone-to-laptop switch", () => {
    expect(kitCss).toContain(".anc-error-page {");
    expect(kitCss).toContain(".anc-error-glyph { display: block; image-rendering: pixelated; }");
    expect(kitCss).toMatch(/@media \(min-width: 768px\) \{\s*\.anc-error-panel__actions \{ grid-auto-flow: column; \}/);
  });
});
