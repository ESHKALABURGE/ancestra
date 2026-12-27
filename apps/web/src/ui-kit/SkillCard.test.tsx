import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  CREATURE_CLASS_IDS,
  CREATURE_PART_SLOTS,
  MysteryBattleCard,
  PART_SLOT_META,
  SKILL_VISUAL_LOOKUP,
  SkillCard,
  skillCardArtSrc,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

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

describe("SkillCard", () => {
  test("renders skill name, illustrated art img, description tooltip, part slot, and root class frame", () => {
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
    expect(out).toContain(desc);
    expect(out).toContain(`title="${desc}"`);
    expect(out).toContain("Crown");
    expect(out).toContain("Ready");
    expect(out).toContain("anc-skill-card__badge--ready");
    expect(out).not.toContain("\u2014");
  });

  test("renders distinct class frames for all 6 root classes plus Wanderyn", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const out = html(
        <SkillCard
          name={`${classId} strike`}
          rootClassId={classId}
          description="Deals clean elemental damage."
        />,
      );
      expect(out, classId).toContain(`anc-skill-card--${classId}`);
      expect(out, classId).toContain(`data-class-id="${classId}"`);
      expect(out, classId).not.toContain("\u2014");
    }
  });

  test("renders all 5 body-part slot tags cleanly", () => {
    for (const partSlot of CREATURE_PART_SLOTS) {
      const out = html(<SkillCard name="Test Move" rootClassId="thalune" partSlot={partSlot} />);
      expect(out, partSlot).toContain(`data-part-slot="${partSlot}"`);
      expect(out, partSlot).toContain(PART_SLOT_META[partSlot].label);
    }
  });

  test("renders EX gilded border, shimmer, and Rare star-gem crest modifiers", () => {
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

  test("keeps toggle semantics stable: aria-pressed is false (not missing) on an unselected pickable card", () => {
    const unselected = html(
      <SkillCard skillId="flame-whip" name="Flame Whip" selected={false} onClick={() => undefined} />,
    );
    expect(unselected).toContain('<button type="button"');
    expect(unselected).toContain('aria-pressed="false"');
    expect(unselected).not.toContain("anc-skill-card--selected");
    expect(unselected).not.toContain("data-selected");

    const actionOnly = html(<SkillCard skillId="flame-whip" name="Flame Whip" onClick={() => undefined} />);
    expect(actionOnly).toContain('<button type="button"');
    expect(actionOnly).not.toContain("aria-pressed");

    const readOnly = html(<SkillCard skillId="flame-whip" name="Flame Whip" selected={false} />);
    expect(readOnly).toContain("<article");
    expect(readOnly).not.toContain("aria-pressed");
  });

  test("renders mystery mode and MysteryBattleCard with carved ? emblem and zero secret leaks", () => {
    const mysteryOut = html(
      <SkillCard
        mystery
        skillId="eclipse-crown"
        name="Eclipse Crown"
        description="Secret effect that must stay hidden."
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
    expect(mysteryOut).not.toContain("<img");
    expect(mysteryOut).not.toContain("\u2014");

    const wrapperOut = html(<MysteryBattleCard partSlot="tail" size="compact" />);
    expect(wrapperOut).toContain("anc-skill-card--mystery");
    expect(wrapperOut).toContain("anc-skill-card--compact");
    expect(wrapperOut).toContain("Tail");
    expect(wrapperOut).toContain(">?<");
    expect(wrapperOut).not.toContain("\u2014");
  });

  test("kit stylesheet defines collectible card classes, dynamic sizing, hover lift, and pixel art rendering", () => {
    expect(kitCss).toContain(".anc-skill-card");
    expect(kitCss).toContain(".anc-skill-card--dock");
    expect(kitCss).toContain(".anc-skill-card--inspector");
    expect(kitCss).toContain(".anc-skill-card--compact");
    expect(kitCss).toContain(".anc-skill-card--mystery");
    expect(kitCss).toContain(".anc-skill-card--rare");
    expect(kitCss).toContain(".anc-skill-card--ex");
    expect(kitCss).toContain(".anc-skill-card--selected");
    expect(kitCss).toContain("translateY(-10px) scale(1.04)");
    expect(kitCss).toContain("clamp(9.5px, 1.05vh, 11.5px)");
    expect(kitCss).toContain("line-clamp: 3");
    expect(kitCss).toContain("image-rendering: pixelated");
  });
});
