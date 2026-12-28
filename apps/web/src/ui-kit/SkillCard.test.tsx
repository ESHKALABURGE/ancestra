import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  CREATURE_CLASS_IDS,
  CREATURE_PART_SLOTS,
  ClassEmblemIcon,
  MysteryBattleCard,
  PART_SLOT_META,
  SKILL_CARD_MAX_TILT_DEG,
  SKILL_METRIC_KINDS,
  SKILL_VISUAL_LOOKUP,
  SkillCard,
  SkillMetricIcon,
  getSkillCardAudioHooks,
  registerSkillCardAudioHooks,
  skillCardArtSrc,
  type SkillCardAudioInfo,
  type SkillCardMetric,
  type SkillCardProps,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

interface FakeCardElement {
  styles: Map<string, string>;
  style: {
    setProperty: (prop: string, value: string) => void;
    getPropertyValue: (prop: string) => string;
  };
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
  parentElement?: {
    children?: unknown[];
    parentElement?: { children?: unknown[] } | null;
  } | null;
}

function createFakeCardElement(
  rect = { left: 100, top: 200, width: 200, height: 250 },
): FakeCardElement {
  const styles = new Map<string, string>();
  return {
    styles,
    style: {
      setProperty(prop: string, value: string) {
        styles.set(prop, value);
      },
      getPropertyValue(prop: string) {
        return styles.get(prop) ?? "";
      },
    },
    getBoundingClientRect: () => rect,
  };
}

interface InteractiveCardHandlers {
  onClick?: (e: { currentTarget: FakeCardElement }) => void;
  onPointerEnter?: (e: { currentTarget: FakeCardElement; pointerType?: string }) => void;
  onPointerMove?: (e: {
    currentTarget: FakeCardElement;
    clientX: number;
    clientY: number;
    pointerType?: string;
  }) => void;
  onPointerLeave?: (e: { currentTarget: FakeCardElement }) => void;
  onFocus?: (e: { currentTarget: FakeCardElement }) => void;
  onBlur?: (e: { currentTarget: FakeCardElement }) => void;
}

function renderSkillCardElement(props: SkillCardProps): ReactElement<InteractiveCardHandlers> {
  let captured: ReactElement | null = null;
  function Probe() {
    captured = SkillCard(props);
    return captured;
  }
  renderToStaticMarkup(<Probe />);
  if (!captured) throw new Error("Expected SkillCard to render an element");
  return captured as ReactElement<InteractiveCardHandlers>;
}

describe("skillCardArtSrc", () => {
  test("resolves Sunfire Halo to its Emberoth skill card art path", () => {
    expect(skillCardArtSrc("sunfire-halo")).toBe("/assets/skill-cards/emberoth/sunfire-halo.png");
  });

  test("resolves all 150 registered skills to /assets/skill-cards/<rootClass>/<skillId>.png", () => {
    const entries = Object.values(SKILL_VISUAL_LOOKUP);
    expect(entries).toHaveLength(150);
    for (const info of entries) {
      expect(skillCardArtSrc(info.skillId)).toBe(`/assets/skill-cards/${info.classId}/${info.skillId}.png`);
    }
  });

  test("prefers the skill's canonical root class over fallbackClassId", () => {
    expect(skillCardArtSrc("sunfire-halo", "thalune")).toBe("/assets/skill-cards/emberoth/sunfire-halo.png");
  });

  test("returns the common crossed-swords artwork path for plain-attack regardless of fallback class", () => {
    expect(skillCardArtSrc("plain-attack")).toBe("/assets/skill-cards/common/plain-attack.png");
    expect(skillCardArtSrc("plain-attack", "emberoth")).toBe("/assets/skill-cards/common/plain-attack.png");
  });

  test("falls back to fallbackClassId for custom skills and returns null when unresolvable", () => {
    expect(skillCardArtSrc("wandering-spark", "wanderyn")).toBe("/assets/skill-cards/wanderyn/wandering-spark.png");
    expect(skillCardArtSrc("wandering-spark")).toBeNull();
    expect(skillCardArtSrc("   ")).toBeNull();
  });
});

describe("ClassEmblemIcon and SkillMetricIcon", () => {
  test("renders crisp 16-bit SVG emblem crests for all 6 root classes plus Wanderyn", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const out = html(<ClassEmblemIcon classId={classId} size={14} />);
      expect(out, classId).toContain("<svg");
      expect(out, classId).toContain('shape-rendering="crispEdges"');
      expect(out, classId).toContain(`data-class-emblem="${classId}"`);
      expect(out, classId).toContain("<path");
    }
  });

  test("renders crisp 16-bit pixel SVG icons for every battle metric kind", () => {
    expect(SKILL_METRIC_KINDS).toHaveLength(18);
    for (const kind of SKILL_METRIC_KINDS) {
      const out = html(<SkillMetricIcon kind={kind} size={14} />);
      expect(out, kind).toContain("<svg");
      expect(out, kind).toContain('shape-rendering="crispEdges"');
      expect(out, kind).toContain(`data-metric-icon="${kind}"`);
      expect(out, kind).toContain("<path");
    }
  });
});

describe("SkillCard", () => {
  test("renders skill name, illustrated art img, description tooltip, part slot, and top-right root class emblem", () => {
    const desc = "Strikes one enemy and leaves a scorching burn for 2 turns.";
    const out = html(
      <SkillCard
        skillId="sunfire-halo"
        name="Sunfire Halo"
        description={desc}
        size="dock"
        badgeText="Ready"
      />,
    );

    expect(out).toContain("<article");
    expect(out).toContain("anc-skill-card--emberoth");
    expect(out).toContain("anc-skill-card--dock");
    expect(out).toContain("anc-skill-card--rare");
    expect(out).toContain("Sunfire Halo");
    expect(out).toContain('src="/assets/skill-cards/emberoth/sunfire-halo.png"');
    expect(out).toContain('data-class-emblem-badge="emberoth"');
    expect(out).toContain('data-class-emblem="emberoth"');
    expect(out).toContain('title="Emberoth · Crown"');
    expect(out).toContain(desc);
    expect(out).toContain(`title="${desc}"`);
    expect(out).toContain("Crown");
    expect(out).toContain("Ready");
    expect(out).toContain("anc-skill-card__badge--ready");
    expect(out).not.toContain("\u2014");
  });

  test("renders distinct full-card elemental skins and top-right emblems for all 6 root classes plus Wanderyn", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const out = html(
        <SkillCard
          name={`${classId} strike`}
          rootClassId={classId}
          partSlot="arms"
          description="Deals clean elemental damage."
        />,
      );
      expect(out, classId).toContain(`anc-skill-card--${classId}`);
      expect(out, classId).toContain(`data-class-id="${classId}"`);
      expect(out, classId).toContain(`data-class-emblem-badge="${classId}"`);
      expect(out, classId).toContain(`data-class-emblem="${classId}"`);
      expect(out, classId).not.toContain("\u2014");
    }
  });

  test("renders scannable visual metric badge tray, targetLabel pill, and preserves accessible description", () => {
    const metrics: SkillCardMetric[] = [
      { kind: "strike", value: "28", label: "Strike for 28 damage" },
      { kind: "poison", value: "24", sub: "3T", label: "Poison 24 over 3 turns" },
    ];
    const desc = "Strikes one enemy for 28 damage and poisons for 24 over 3 turns.";
    const out = html(
      <SkillCard
        skillId="eclipse-scythes"
        name="Eclipse Scythes"
        description={desc}
        metrics={metrics}
        targetLabel="1 Enemy"
        ex
        interactive
        size="dock"
      />,
    );

    expect(out).toContain("anc-skill-card--noctharn");
    expect(out).toContain("anc-skill-card--has-metrics");
    expect(out).toContain('data-has-metrics="true"');
    expect(out).toContain('data-skill-metrics="true"');
    expect(out).toContain('data-metric-kind="strike"');
    expect(out).toContain('data-metric-kind="poison"');
    expect(out).toContain('data-metric-icon="strike"');
    expect(out).toContain('data-metric-icon="poison"');
    expect(out).toContain(">28<");
    expect(out).toContain(">24<");
    expect(out).toContain(">3T<");
    expect(out).toContain('data-skill-target="true"');
    expect(out).toContain('data-metric-icon="target"');
    expect(out).toContain("1 Enemy");
    expect(out).toContain(`<span class="anc-sr-only">${desc}</span>`);
    expect(out).toContain(`title="${desc}"`);
    expect(out).not.toContain("anc-skill-card__body");
    expect(out).not.toContain("\u2014");
  });

  test("renders all 16 battle metric kinds with bold values inside SkillCard metric trays", () => {
    const sampleMetrics: readonly SkillCardMetric[] = [
      { kind: "strike", value: "28" },
      { kind: "sweep", value: "20", sub: "ALL" },
      { kind: "flurry", value: "24", sub: "3x" },
      { kind: "heal", value: "+26" },
      { kind: "shield", value: "24", sub: "2T" },
      { kind: "recovery", value: "+18", sub: "3T" },
      { kind: "burn", value: "24", sub: "3T" },
      { kind: "poison", value: "24", sub: "3T" },
      { kind: "dot", value: "18", sub: "2T" },
      { kind: "stun", value: "STUN" },
      { kind: "provoke", value: "TAUNT", sub: "2T" },
      { kind: "speedUp", value: "+20%", sub: "SPD" },
      { kind: "speedDown", value: "-20%", sub: "SPD" },
      { kind: "invisible", value: "STEALTH" },
      { kind: "cleanse", value: "CLEANSE" },
      { kind: "empower", value: "+20%", sub: "ATK" },
      { kind: "expose", value: "EXPOSE" },
    ];

    for (const metric of sampleMetrics) {
      const out = html(
        <SkillCard
          name="Metric Test"
          rootClassId="zephyrn"
          metrics={[metric]}
          targetLabel="Self"
        />,
      );
      expect(out, metric.kind).toContain(`data-metric-kind="${metric.kind}"`);
      expect(out, metric.kind).toContain(`data-metric-icon="${metric.kind}"`);
      expect(out, metric.kind).toContain(`>${metric.value}<`);
      if (metric.sub) expect(out, metric.kind).toContain(`>${metric.sub}<`);
      expect(out, metric.kind).not.toContain("\u2014");
    }
  });

  test("renders all 5 body-part slot tags cleanly", () => {
    for (const partSlot of CREATURE_PART_SLOTS) {
      const out = html(<SkillCard name="Test Move" rootClassId="thalune" partSlot={partSlot} />);
      expect(out, partSlot).toContain(`data-part-slot="${partSlot}"`);
      expect(out, partSlot).toContain(PART_SLOT_META[partSlot].label);
    }
  });

  test("renders EX gilded double-border, shimmer, and Rare star-gem crest modifiers", () => {
    const out = html(
      <SkillCard
        skillId="ocean-halo"
        name="Ocean Halo"
        description="Cleanses and shields all allies."
        rare
        ex
        size="inspector"
      />,
    );

    expect(out).toContain("anc-skill-card--thalune");
    expect(out).toContain("anc-skill-card--inspector");
    expect(out).toContain("anc-skill-card--rare");
    expect(out).toContain("anc-skill-card--ex");
    expect(out).toContain('data-rare="true"');
    expect(out).toContain('data-ex="true"');
    expect(out).toContain("anc-skill-card__rare-crest");
    expect(out).toContain("anc-skill-card__ex-shimmer");
    expect(out).toContain("anc-skill-card__ex-pill");
    expect(out).toContain(">EX<");

    const notRare = html(<SkillCard skillId="ocean-halo" name="Ocean Halo" rare={false} />);
    expect(notRare).not.toContain("anc-skill-card--rare");
    expect(notRare).not.toContain("anc-skill-card__rare-crest");
  });

  test("renders plain-attack with common art img and crossed-blades pixel emblem fallback", () => {
    const out = html(
      <SkillCard
        skillId="plain-attack"
        name="Plain Attack"
        description="Strikes one enemy with no wait."
        badgeText="Plain"
        size="compact"
      />,
    );

    expect(out).toContain("anc-skill-card--plain");
    expect(out).toContain("anc-skill-card--compact");
    expect(out).toContain("anc-skill-card__badge--plain");
    expect(out).toContain("anc-skill-card__art-emblem");
    expect(out).toContain('src="/assets/skill-cards/common/plain-attack.png"');
    expect(out).toContain("<svg");
    expect(out).not.toContain("\u2014");
  });

  test("supports interactive button, selected glow, disabled cooldown state, and click handling", () => {
    const onClick = vi.fn();

    const selectedOut = html(
      <SkillCard
        skillId="flame-whip"
        name="Flame Whip"
        description="Lashes one enemy with fire."
        interactive
        selected
        onClick={onClick}
        ariaLabel="Choose Flame Whip"
      />,
    );
    expect(selectedOut).toContain('<button type="button"');
    expect(selectedOut).toContain("anc-skill-card--interactive");
    expect(selectedOut).toContain("anc-skill-card--selected");
    expect(selectedOut).toContain('aria-pressed="true"');
    expect(selectedOut).toContain('aria-label="Choose Flame Whip"');
    expect(selectedOut).toContain('data-selected="true"');
    expect(selectedOut).not.toContain('disabled=""');

    const disabledOut = html(
      <SkillCard
        skillId="flame-whip"
        name="Flame Whip"
        description="Lashes one enemy with fire."
        badgeText="Wait 1"
        interactive
        disabled
        onClick={onClick}
      />,
    );
    expect(disabledOut).toContain('<button type="button"');
    expect(disabledOut).toContain('disabled=""');
    expect(disabledOut).toContain("anc-skill-card--disabled");
    expect(disabledOut).toContain('data-disabled="true"');
    expect(disabledOut).toContain("anc-skill-card__badge--wait");
    expect(disabledOut).toContain("Wait 1");
  });

  test("renders mystery mode and MysteryBattleCard with carved ? emblem and zero secret leaks", () => {
    const mysteryOut = html(
      <SkillCard
        mystery
        skillId="eclipse-crown"
        name="Eclipse Crown"
        description="Secret effect that must stay hidden."
        metrics={[{ kind: "stun", value: "STUN" }]}
        targetLabel="All Enemies"
        partSlot="crown"
        ex
        size="inspector"
      />,
    );

    expect(mysteryOut).toContain("<article");
    expect(mysteryOut).toContain("anc-skill-card--mystery");
    expect(mysteryOut).toContain("anc-skill-card--ex");
    expect(mysteryOut).toContain('data-mystery="true"');
    expect(mysteryOut).toContain('data-part-slot="crown"');
    expect(mysteryOut).toContain("Crown");
    expect(mysteryOut).toContain("anc-skill-card__mystery-seal");
    expect(mysteryOut).toContain(">?<");
    expect(mysteryOut).toContain("Undiscovered");
    expect(mysteryOut).toContain(">EX<");
    expect(mysteryOut).not.toContain("Eclipse Crown");
    expect(mysteryOut).not.toContain("Secret effect");
    expect(mysteryOut).not.toContain("eclipse-crown");
    expect(mysteryOut).not.toContain("STUN");
    expect(mysteryOut).not.toContain("All Enemies");
    expect(mysteryOut).not.toContain("<img");
    expect(mysteryOut).not.toContain("\u2014");

    const wrapperOut = html(<MysteryBattleCard partSlot="tail" size="compact" />);
    expect(wrapperOut).toContain("anc-skill-card--mystery");
    expect(wrapperOut).toContain("anc-skill-card--compact");
    expect(wrapperOut).toContain("Tail");
    expect(wrapperOut).toContain(">?<");
    expect(wrapperOut).not.toContain("\u2014");
  });

  test("kit stylesheet defines full root-class skins, metric tray, emblem medallion, 3D tilt, foil glint, fan spread, and pixel rendering", () => {
    expect(kitCss).toContain(".anc-skill-card");
    expect(kitCss).toContain(".anc-skill-card--dock");
    expect(kitCss).toContain(".anc-skill-card--inspector");
    expect(kitCss).toContain(".anc-skill-card--compact");
    expect(kitCss).toContain(".anc-skill-card--noctharn");
    expect(kitCss).toContain("#1A112B");
    expect(kitCss).toContain("#33140F");
    expect(kitCss).toContain("#2A2420");
    expect(kitCss).toContain("#0F283A");
    expect(kitCss).toContain("#10302B");
    expect(kitCss).toContain("#142E19");
    expect(kitCss).toContain(".anc-skill-card__emblem");
    expect(kitCss).toContain(".anc-skill-card__metrics");
    expect(kitCss).toContain(".anc-skill-card__target");
    expect(kitCss).toContain(".anc-skill-card__foil-glint");
    expect(kitCss).toContain(".anc-skill-card--mystery");
    expect(kitCss).toContain(".anc-skill-card--rare");
    expect(kitCss).toContain(".anc-skill-card--ex");
    expect(kitCss).toContain(".anc-skill-card--selected");
    expect(kitCss).toContain(
      "perspective(680px) translateY(-9px) scale(1.035) rotateX(var(--anc-tilt-x, 0deg)) rotateY(var(--anc-tilt-y, 0deg))",
    );
    expect(kitCss).toContain("translateY(-2px) scale(0.975)");
    expect(kitCss).toContain(".anc-b-card-hand");
    expect(kitCss).toContain(".anc-pvp-card-hand");
    expect(kitCss).toContain('[data-card-hand="true"]');
    expect(kitCss).toContain("translateX(-4px) rotate(-1.2deg)");
    expect(kitCss).toContain("translateX(4px) rotate(1.2deg)");
    expect(kitCss).toContain("clamp(9.5px, 1.05vh, 11.5px)");
    expect(kitCss).toContain("line-clamp: 3");
    expect(kitCss).toContain("image-rendering: pixelated");
  });

  test("renders a dedicated Origin section apart from mechanical effects on large lore cards across all classes (#501)", () => {
    const desc = "A spark lands on one enemy, which takes much more damage for a few turns.";
    const origin = "On the first cold night, Emberoth struck stone after stone until a spark jumped and landed in their hair. It never quite went out.";

    for (const classId of CREATURE_CLASS_IDS) {
      const out = html(
        <SkillCard
          name={`${classId} relic`}
          description={desc}
          originStory={origin}
          mode="lore"
          rootClassId={classId}
          partSlot="crown"
          size="inspector"
        />,
      );

      expect(out, classId).toContain("anc-skill-card--lore");
      expect(out, classId).toContain("anc-skill-card--has-origin");
      expect(out, classId).toContain('data-card-mode="lore"');
      expect(out, classId).toContain('data-has-origin="true"');
      expect(out, classId).toContain('data-skill-origin="true"');
      expect(out, classId).toContain("anc-skill-card__origin-label");
      expect(out, classId).toContain(">Origin<");
      expect(out, classId).toContain(`<span class="anc-skill-card__origin-text">${origin}</span>`);

      // Mechanical effect body ends strictly before the dedicated Origin section starts
      const bodyEnd = out.indexOf("anc-skill-card__desc");
      const originStart = out.indexOf("anc-skill-card__origin");
      expect(bodyEnd, classId).toBeGreaterThan(-1);
      expect(originStart, classId).toBeGreaterThan(bodyEnd);
      expect(out, classId).not.toContain("\u2014");
    }

    // showOrigin opt-in works on large cards when mode is not battle
    const optIn = html(
      <SkillCard
        skillId="spark-tuft"
        name="Spark Tuft"
        description={desc}
        originStory={origin}
        showOrigin
        size="inspector"
      />,
    );
    expect(optIn).toContain('data-skill-origin="true"');
    expect(optIn).toContain(origin);

    // Blank origin never renders an empty origin plaque
    const blankOrigin = html(
      <SkillCard
        skillId="spark-tuft"
        name="Spark Tuft"
        description={desc}
        originStory="   "
        mode="lore"
        size="inspector"
      />,
    );
    expect(blankOrigin).not.toContain('data-skill-origin="true"');
    expect(blankOrigin).not.toContain("anc-skill-card__origin");

    // Stylesheet defines distinct origin styling, strict 4:3 artwork, unified auto height, and snug non-stretching text boxes
    expect(kitCss).toContain(".anc-skill-card__origin");
    expect(kitCss).toContain(".anc-skill-card__origin-label");
    expect(kitCss).toContain(".anc-skill-card__origin-text");
    expect(kitCss).toContain(".anc-skill-card--lore .anc-skill-card__art");
    expect(kitCss).toContain("aspect-ratio: 4 / 3;");
    expect(kitCss).toContain("height: auto !important;");
    expect(kitCss).toContain("max-height: none !important;");
    expect(kitCss).toContain(".anc-skill-card--lore .anc-skill-card__origin-text");
  });

  test("never renders or leaks origin stories on battle, metric, compact, or undiscovered ? cards (D-75, #501)", () => {
    const secretOrigin = "Secret ancestral legend that must never appear in battle or on a mystery card.";
    const desc = "Strikes one enemy for heavy damage.";

    const cases: Array<{ label: string; markup: string }> = [
      {
        label: "default battle mode",
        markup: html(
          <SkillCard
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            size="inspector"
          />,
        ),
      },
      {
        label: "explicit mode=battle even with showOrigin",
        markup: html(
          <SkillCard
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            mode="battle"
            showOrigin
            size="inspector"
          />,
        ),
      },
      {
        label: "battle metrics tray card",
        markup: html(
          <SkillCard
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            metrics={[{ kind: "strike", value: "28" }]}
            mode="lore"
            showOrigin
            size="dock"
          />,
        ),
      },
      {
        label: "compact card",
        markup: html(
          <SkillCard
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            mode="lore"
            showOrigin
            size="compact"
          />,
        ),
      },
      {
        label: "mystery=true card",
        markup: html(
          <SkillCard
            mystery
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            mode="lore"
            showOrigin
            partSlot="crown"
            size="inspector"
          />,
        ),
      },
      {
        label: "discovered=false card",
        markup: html(
          <SkillCard
            discovered={false}
            skillId="spark-tuft"
            name="Spark Tuft"
            description={desc}
            originStory={secretOrigin}
            mode="lore"
            showOrigin
            partSlot="crown"
            size="inspector"
          />,
        ),
      },
      {
        label: "MysteryBattleCard wrapper",
        markup: html(<MysteryBattleCard partSlot="crown" size="inspector" />),
      },
    ];

    for (const { label, markup } of cases) {
      expect(markup, label).not.toContain(secretOrigin);
      expect(markup, label).not.toContain("Secret ancestral legend");
      expect(markup, label).not.toContain("anc-skill-card__origin");
      expect(markup, label).not.toContain('data-skill-origin="true"');
      expect(markup, label).not.toContain("\u2014");
    }
  });
});

describe("SkillCard tactile 3D physics, foil glint, and audio hooks (#481)", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    registerSkillCardAudioHooks(null);
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  test("renders dynamic specular foil glint layer inside shimmer clip for standard, rare, and EX cards", () => {
    const standardOut = html(<SkillCard skillId="flame-whip" name="Flame Whip" interactive />);
    expect(standardOut).toContain("anc-skill-card__shimmer-clip");
    expect(standardOut).toContain("anc-skill-card__foil-glint");
    expect(standardOut).not.toContain("anc-skill-card__ex-shimmer");
    expect(standardOut).not.toContain("\u2014");

    const exOut = html(<SkillCard skillId="sunfire-halo" name="Sunfire Halo" ex rare interactive />);
    expect(exOut).toContain("anc-skill-card__shimmer-clip");
    expect(exOut).toContain("anc-skill-card__ex-shimmer");
    expect(exOut).toContain("anc-skill-card__foil-glint");
    expect(exOut).not.toContain("\u2014");
  });

  test("onPointerMove updates --anc-tilt-x, --anc-tilt-y, --anc-glint-x, and --anc-glint-y and onPointerLeave/onBlur reset them cleanly", () => {
    expect(SKILL_CARD_MAX_TILT_DEG).toBe(4.5);
    const el = renderSkillCardElement({
      skillId: "sunfire-halo",
      name: "Sunfire Halo",
      interactive: true,
    });
    const target = createFakeCardElement({ left: 100, top: 200, width: 200, height: 250 });

    // Top-right corner: nx = +1, ny = -1 -> tiltX = +4.50deg, tiltY = +4.50deg, glint = 100.0% / 0.0%
    el.props.onPointerMove?.({ currentTarget: target, clientX: 300, clientY: 200, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("4.50deg");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("4.50deg");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("100.0%");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("0.0%");

    // Bottom-left corner: nx = -1, ny = +1 -> tiltX = -4.50deg, tiltY = -4.50deg, glint = 0.0% / 100.0%
    el.props.onPointerMove?.({ currentTarget: target, clientX: 100, clientY: 450, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("-4.50deg");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("-4.50deg");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("0.0%");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("100.0%");

    // Exact center: normalized zero without signed "-0.00deg"
    el.props.onPointerMove?.({ currentTarget: target, clientX: 200, clientY: 325, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("0.00deg");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("0.00deg");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("50.0%");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("50.0%");

    // Touch pointers do not overwrite tilt
    el.props.onPointerMove?.({ currentTarget: target, clientX: 300, clientY: 200, pointerType: "touch" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("0.00deg");

    // Tilt again then verify onPointerLeave resets cleanly to 0deg / 50%
    el.props.onPointerMove?.({ currentTarget: target, clientX: 300, clientY: 200, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("4.50deg");
    el.props.onPointerLeave?.({ currentTarget: target });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("0deg");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("0deg");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("50%");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("50%");

    // Tilt again then verify onBlur also resets cleanly to 0deg / 50%
    el.props.onPointerMove?.({ currentTarget: target, clientX: 100, clientY: 450, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("-4.50deg");
    el.props.onBlur?.({ currentTarget: target });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("0deg");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("0deg");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("50%");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("50%");
  });

  test("fires onCardHover, onCardPress, and global registerSkillCardAudioHooks with exact audio payload", () => {
    const onCardHover = vi.fn();
    const onCardPress = vi.fn();
    const onClick = vi.fn();
    const globalHover = vi.fn();
    const globalPress = vi.fn();
    const globalDisabledPress = vi.fn();

    const unregister = registerSkillCardAudioHooks({
      onHover: globalHover,
      onPress: globalPress,
      onDisabledPress: globalDisabledPress,
    });
    expect(getSkillCardAudioHooks()?.onHover).toBe(globalHover);

    const el = renderSkillCardElement({
      skillId: "eclipse-scythes",
      name: "Eclipse Scythes",
      ex: true,
      hoverIndex: 2,
      interactive: true,
      onClick,
      onCardHover,
      onCardPress,
    });
    const target = createFakeCardElement();
    const expectedInfo: SkillCardAudioInfo = {
      index: 2,
      rootClassId: "noctharn",
      ex: true,
      disabled: false,
    };

    // Pointer enter triggers hover audio once; subsequent focus while pointer is inside does not double-fire
    el.props.onPointerEnter?.({ currentTarget: target });
    el.props.onFocus?.({ currentTarget: target });
    expect(onCardHover).toHaveBeenCalledTimes(1);
    expect(onCardHover).toHaveBeenCalledWith(expectedInfo);
    expect(globalHover).toHaveBeenCalledTimes(1);
    expect(globalHover).toHaveBeenCalledWith(expectedInfo);

    // Leaving and re-focusing via keyboard fires hover audio cleanly
    el.props.onPointerLeave?.({ currentTarget: target });
    el.props.onFocus?.({ currentTarget: target });
    expect(onCardHover).toHaveBeenCalledTimes(2);
    expect(globalHover).toHaveBeenCalledTimes(2);

    // Click triggers press callbacks + screen onClick, never disabled press
    el.props.onClick?.({ currentTarget: target });
    expect(onCardPress).toHaveBeenCalledTimes(1);
    expect(onCardPress).toHaveBeenCalledWith(expectedInfo);
    expect(globalPress).toHaveBeenCalledTimes(1);
    expect(globalPress).toHaveBeenCalledWith(expectedInfo);
    expect(globalDisabledPress).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);

    // Unregistering stops global audio callbacks while local callbacks keep working
    unregister();
    expect(getSkillCardAudioHooks()).toBeNull();
    el.props.onClick?.({ currentTarget: target });
    expect(globalPress).toHaveBeenCalledTimes(1);
    expect(onCardPress).toHaveBeenCalledTimes(2);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  test("infers hand index automatically for both direct card hands and slot-wrapped PvP hands when hoverIndex is omitted", () => {
    const globalHover = vi.fn();
    registerSkillCardAudioHooks({ onHover: globalHover });

    const el = renderSkillCardElement({
      skillId: "ocean-halo",
      name: "Ocean Halo",
      interactive: true,
    });

    // Slot-wrapped hand (matches .anc-pvp-card-hand > .anc-pvp-card-slot > SkillCard)
    const slot0 = { children: [{}], parentElement: null as { children?: unknown[] } | null };
    const slot1 = { children: [{}], parentElement: null as { children?: unknown[] } | null };
    const slot2 = { children: [] as unknown[], parentElement: null as { children?: unknown[] } | null };
    const hand = { children: [slot0, slot1, slot2] };
    slot0.parentElement = hand;
    slot1.parentElement = hand;
    slot2.parentElement = hand;

    const cardTarget = createFakeCardElement();
    slot2.children.push(cardTarget);
    cardTarget.parentElement = slot2;

    el.props.onPointerEnter?.({ currentTarget: cardTarget });
    expect(globalHover).toHaveBeenCalledWith({
      index: 2,
      rootClassId: "thalune",
      ex: false,
      disabled: false,
    });

    // Direct card hand (matches .anc-b-card-hand > SkillCard)
    const directCard = createFakeCardElement();
    directCard.parentElement = { children: [{}, directCard, {}], parentElement: null };
    el.props.onPointerEnter?.({ currentTarget: directCard });
    expect(globalHover).toHaveBeenLastCalledWith({
      index: 1,
      rootClassId: "thalune",
      ex: false,
      disabled: false,
    });

    // Throwing global audio hooks never block player move submission
    const onClick = vi.fn();
    registerSkillCardAudioHooks({
      onPress: () => {
        throw new Error("AudioContext blocked");
      },
    });
    const clickEl = renderSkillCardElement({
      skillId: "ocean-halo",
      name: "Ocean Halo",
      interactive: true,
      onClick,
    });
    clickEl.props.onClick?.({ currentTarget: createFakeCardElement() });
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("disabled cards do not tilt on pointer move, do not trigger onClick, and fire onDisabledPress cleanly", () => {
    const onClick = vi.fn();
    const onCardPress = vi.fn();
    const globalPress = vi.fn();
    const globalDisabledPress = vi.fn();
    const globalHover = vi.fn();

    registerSkillCardAudioHooks({
      onHover: globalHover,
      onPress: globalPress,
      onDisabledPress: globalDisabledPress,
    });

    const el = renderSkillCardElement({
      skillId: "flame-whip",
      name: "Flame Whip",
      hoverIndex: 1,
      ex: true,
      interactive: true,
      disabled: true,
      onClick,
      onCardPress,
    });
    const target = createFakeCardElement();

    el.props.onPointerMove?.({ currentTarget: target, clientX: 300, clientY: 200, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("");
    expect(target.style.getPropertyValue("--anc-glint-x")).toBe("");
    expect(target.style.getPropertyValue("--anc-glint-y")).toBe("");

    el.props.onClick?.({ currentTarget: target });
    const expectedDisabledInfo: SkillCardAudioInfo = {
      index: 1,
      rootClassId: "emberoth",
      ex: true,
      disabled: true,
    };
    expect(onClick).not.toHaveBeenCalled();
    expect(globalPress).not.toHaveBeenCalled();
    expect(onCardPress).toHaveBeenCalledWith(expectedDisabledInfo);
    expect(globalDisabledPress).toHaveBeenCalledTimes(1);
    expect(globalDisabledPress).toHaveBeenCalledWith(expectedDisabledInfo);
  });

  test("respects prefers-reduced-motion in both JS tilt guard and CSS stylesheet with zero em dashes", () => {
    (globalThis as { window?: unknown }).window = {
      matchMedia: (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }),
    };

    const el = renderSkillCardElement({
      skillId: "sunfire-halo",
      name: "Sunfire Halo",
      interactive: true,
    });
    const target = createFakeCardElement();
    el.props.onPointerMove?.({ currentTarget: target, clientX: 300, clientY: 200, pointerType: "mouse" });
    expect(target.style.getPropertyValue("--anc-tilt-x")).toBe("");
    expect(target.style.getPropertyValue("--anc-tilt-y")).toBe("");

    const reducedMotionIdx = kitCss.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(reducedMotionIdx).toBeGreaterThan(-1);
    const reducedSection = kitCss.slice(reducedMotionIdx);
    expect(reducedSection).toContain(".anc-skill-card__foil-glint");
    expect(reducedSection).toContain("display: none");
    expect(reducedSection).toContain(".anc-skill-card--interactive:not(:disabled):hover");
    expect(reducedSection).toContain(".anc-skill-card--interactive:not(:disabled):active");
    expect(reducedSection).toContain(".anc-b-card-hand");
    expect(reducedSection).toContain(".anc-pvp-card-hand");
    expect(reducedSection).toContain('[data-card-hand="true"]');
    expect(reducedSection).toContain("transform: none");
    expect(kitCss).not.toContain("\u2014");
  });
});
