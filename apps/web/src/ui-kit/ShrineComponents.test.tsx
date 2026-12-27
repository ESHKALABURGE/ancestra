import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  CLASS_META,
  CREATURE_CLASS_IDS,
  CREATURE_PART_SLOTS,
  ClassBadge,
  MysterySkillCard,
  RegionModifierBanner,
  RpgInput,
  RpgModal,
  RpgSelect,
  RpgTextarea,
  colors,
  formatModifierPercent,
  formatRegionModifierHeadline,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("MysterySkillCard (#196, D-75)", () => {
  test("renders dark-plum & gilded ? card for every body part slot while hiding skill info", () => {
    for (const part of CREATURE_PART_SLOTS) {
      const out = html(<MysterySkillCard part={part} />);
      expect(out).toContain('data-mystery="true"');
      expect(out).toContain(`data-part="${part}"`);
      expect(out).toContain('<span class="anc-mystery-card__q">?</span>');
      expect(out).toContain("Undiscovered");
      expect(out).toContain('role="group"');
      expect(out).toContain("anc-mystery-card__shimmer");
    }
  });

  test("supports compact and EX mystery variants", () => {
    const out = html(<MysterySkillCard part="crown" compact ex />);
    expect(out).toContain("anc-mystery-card--compact");
    expect(out).toContain("anc-mystery-card--ex");
    expect(out).toContain('aria-label="Undiscovered Crown skill (EX)"');
    expect(out).toContain(">EX</span>");
    expect(out).not.toContain("anc-mystery-card__caption");
  });
});

describe("RegionModifierBanner (#196, D-76)", () => {
  test("formats signed damage percentages cleanly", () => {
    expect(formatModifierPercent(10)).toBe("+10%");
    expect(formatModifierPercent(-15)).toBe("-15%");
    expect(formatModifierPercent(0)).toBe("0%");
    expect(formatModifierPercent(Number.NaN)).toBe("0%");
    expect(formatRegionModifierHeadline("Volcano Slopes", "Emberoth", 10)).toBe(
      "+10% Emberoth damage in Volcano Slopes",
    );
  });

  test("renders buff banner with class emblem, headline, and D-76 tooltip", () => {
    const out = html(<RegionModifierBanner regionName="Volcano Slopes" classId="emberoth" damagePercent={10} />);
    expect(out).toContain("anc-region-banner--buff");
    expect(out).toContain("anc-region-banner--emberoth");
    expect(out).toContain("+10% Emberoth damage in Volcano Slopes");
    expect(out).toContain("never in PvP");
    expect(out).toContain('title="Applies to every Emberoth fighting in Volcano Slopes');
  });

  test("renders debuff banner and compact mode", () => {
    const out = html(
      <RegionModifierBanner
        regionName="Mist Basin"
        classId="thalune"
        damagePercent={-12}
        compact
        tooltip="Custom note"
      />,
    );
    expect(out).toContain("anc-region-banner--debuff");
    expect(out).toContain("anc-region-banner--compact");
    expect(out).toContain("-12%");
    expect(out).toContain('title="Custom note"');
    expect(out).not.toContain("anc-region-banner__note");
  });
});

describe("ClassBadge", () => {
  test("renders all 6 root classes and Wanderyn with accessible contrast and icons", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const meta = CLASS_META[classId];
      expect(contrast(colors.white, meta.color), `${classId} contrast`).toBeGreaterThanOrEqual(4.5);

      const out = html(<ClassBadge classId={classId} showElement />);
      expect(out).toContain(`anc-class-badge--${classId}`);
      expect(out).toContain(meta.name);
      expect(out).toContain(meta.element);
      expect(out).toContain("<svg");
    }
  });

  test("supports sm size, hidden icon, and graceful unknown fallback", () => {
    const out = html(<ClassBadge classId="unknown-class" size="sm" showIcon={false} />);
    expect(out).toContain("anc-class-badge--sm");
    expect(out).toContain("Unknown-class");
    expect(out).not.toContain("<svg");
  });
});

describe("RpgModal", () => {
  test("renders nothing when closed", () => {
    expect(html(<RpgModal open={false} title="Capture">Roll</RpgModal>)).toBe("");
  });

  test("renders accessible dialog with title, body, footer and close handler", () => {
    const onClose = vi.fn();
    const out = html(
      <RpgModal open title="Capture Roll" onClose={onClose} size="sm" footer={<button type="button">Done</button>}>
        Try to capture!
      </RpgModal>,
    );
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    const id = /<h2 id="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`aria-labelledby="${id}"`);
    expect(out).toContain("anc-modal--sm");
    expect(out).toContain("Capture Roll");
    expect(out).toContain("Try to capture!");
    expect(out).toContain("Done");
    expect(out).toContain('aria-label="Close dialog"');

    const withoutClose = html(<RpgModal open title="Notice">Locked</RpgModal>);
    expect(withoutClose).not.toContain('aria-label="Close dialog"');
  });
});

describe("RpgInput, RpgSelect, RpgTextarea & global form coherence", () => {
  test("renders labelled parchment input with linked id and error alert", () => {
    const out = html(<RpgInput label="Wager" error="Too high" placeholder="0" />);
    const id = /for="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`id="${id}"`);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('role="alert"');
    expect(out).toContain("Too high");
  });

  test("renders select and textarea with hints", () => {
    const sel = html(
      <RpgSelect label="Size" hint="Pick team size">
        <option value="3">3v3</option>
      </RpgSelect>,
    );
    expect(sel).toContain("anc-select");
    expect(sel).toContain("Pick team size");

    const area = html(<RpgTextarea label="Reason" placeholder="Explain objection" />);
    expect(area).toContain("anc-textarea");
    expect(area).toContain("Explain objection");
  });

  test("global kit stylesheet styles native inputs inside .anc-frame, .anc-app, and .anc-page", () => {
    expect(kitCss).toContain(".anc-app input");
    expect(kitCss).toContain(".anc-page input");
    expect(kitCss).toContain(".anc-frame input");
    expect(kitCss).toContain(".anc-mystery-card");
    expect(kitCss).toContain(".anc-region-banner");
    expect(kitCss).toContain(".anc-vfx");
    expect(kitCss).toContain(".anc-modal");
  });
});
