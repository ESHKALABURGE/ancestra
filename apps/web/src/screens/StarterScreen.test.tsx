import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import briarothClass from "../../../../content/classes/briaroth.json";
import emberothClass from "../../../../content/classes/emberoth.json";
import gravornClass from "../../../../content/classes/gravorn.json";
import noctharnClass from "../../../../content/classes/noctharn.json";
import thaluneClass from "../../../../content/classes/thalune.json";
import zephyrnClass from "../../../../content/classes/zephyrn.json";
import { PART_SLOT_META } from "../ui-kit";
import { WANDERYN_CLASS_STORY } from "./classLore";
import type { Starter } from "./CreatePlayerScreen";
import {
  CLASS_LINEAGE_LORE,
  resolveStarterLore,
  resolveStarterSkillCards,
  resolveStarterSkillDescription,
  StarterScreen,
} from "./StarterScreen";
import { starterScreenCss } from "./starterScreenStyles";

const textOf = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/'/g, "&#x27;");

const CLASS_FILES = [briarothClass, emberothClass, gravornClass, noctharnClass, thaluneClass, zephyrnClass] as const;

const DESCRIPTION_BY_ID = new Map<string, string>(
  CLASS_FILES.flatMap((classFile) => classFile.skills.map((skill) => [skill.id, skill.description] as const)),
);

function descriptionOf(skillId: string): string {
  const found = DESCRIPTION_BY_ID.get(skillId);
  if (!found) throw new Error(`Missing skill description in content/classes for ${skillId}`);
  return found;
}

const EMBEROTH_STARTER: Starter = {
  className: "Emberoth",
  skills: [
    { part: "crown", name: "Ember Circlet", description: descriptionOf("ember-circlet") },
    { part: "eyes", name: "Spark Glance", description: descriptionOf("spark-glance") },
    { part: "arms", name: "Ember Claws", description: descriptionOf("ember-claws") },
    { part: "mantle", name: "Smoke Cloak", description: descriptionOf("smoke-cloak") },
    { part: "tail", name: "Spark Trail", description: descriptionOf("spark-trail") },
  ],
};

const ALL_STARTER_SAMPLES: readonly Starter[] = [
  EMBEROTH_STARTER,
  {
    className: "Gravorn",
    skills: [
      { part: "crown", name: "Pebble Ring", description: descriptionOf("pebble-ring") },
      { part: "eyes", name: "Slate Stare", description: descriptionOf("slate-stare") },
      { part: "arms", name: "Slate Blades", description: descriptionOf("slate-blades") },
      { part: "mantle", name: "Pebble Coat", description: descriptionOf("pebble-coat") },
      { part: "tail", name: "Slate Tail", description: descriptionOf("slate-tail") },
    ],
  },
  {
    className: "Thalune",
    skills: [
      { part: "crown", name: "Dew Drops", description: descriptionOf("dew-drops") },
      { part: "eyes", name: "Stream Gaze", description: descriptionOf("stream-gaze") },
      { part: "arms", name: "Dew Ribbons", description: descriptionOf("dew-ribbons") },
      { part: "mantle", name: "Dew Veil", description: descriptionOf("dew-veil") },
      { part: "tail", name: "Dew Trail", description: descriptionOf("dew-trail") },
    ],
  },
  {
    className: "Zephyrn",
    skills: [
      { part: "crown", name: "Breath Plume", description: descriptionOf("breath-plume") },
      { part: "eyes", name: "Breeze Eyes", description: descriptionOf("breeze-eyes") },
      { part: "arms", name: "Breath Fins", description: descriptionOf("breath-fins") },
      { part: "mantle", name: "Breeze Scarf", description: descriptionOf("breeze-scarf") },
      { part: "tail", name: "Breath Ribbon", description: descriptionOf("breath-ribbon") },
    ],
  },
  {
    className: "Noctharn",
    skills: [
      { part: "crown", name: "Dusk Ears", description: descriptionOf("dusk-ears") },
      { part: "eyes", name: "Shadow Stare", description: descriptionOf("shadow-stare") },
      { part: "arms", name: "Dusk Claws", description: descriptionOf("dusk-claws") },
      { part: "mantle", name: "Shadow Shroud", description: descriptionOf("shadow-shroud") },
      { part: "tail", name: "Dusk Tail", description: descriptionOf("dusk-tail") },
    ],
  },
  {
    className: "Briaroth",
    skills: [
      { part: "crown", name: "Seed Cap", description: descriptionOf("seed-cap") },
      { part: "eyes", name: "Seed Eyes", description: descriptionOf("seed-eyes") },
      { part: "arms", name: "Sprout Fists", description: descriptionOf("sprout-fists") },
      { part: "mantle", name: "Sprout Cloak", description: descriptionOf("sprout-cloak") },
      { part: "tail", name: "Sprout Tail", description: descriptionOf("sprout-tail") },
    ],
  },
  {
    className: "Wanderyn",
    skills: [
      { part: "crown", name: "Spark Tuft", description: descriptionOf("spark-tuft") },
      { part: "eyes", name: "Dew Eyes", description: descriptionOf("dew-eyes") },
      { part: "arms", name: "Pebble Knuckles", description: descriptionOf("pebble-knuckles") },
      { part: "mantle", name: "Breath Wisps", description: descriptionOf("breath-wisps") },
      { part: "tail", name: "Seed Rattle", description: descriptionOf("seed-rattle") },
    ],
  },
];

describe("Ceremonial StarterScreen styles (#487)", () => {
  test("locks desktop reveal to a zero-scroll 100dvh viewport, unclips lore card text, and guards mobile overflow", () => {
    expect(starterScreenCss).toContain("height: 100dvh;");
    expect(starterScreenCss).toContain("max-height: 100dvh;");
    expect(starterScreenCss).toContain("overflow: hidden;");
    expect(starterScreenCss).toContain("overflow-x: hidden;");
    expect(starterScreenCss).toContain("grid-template-columns: repeat(5, minmax(0, 1fr));");
    expect(starterScreenCss).toContain("scroll-snap-type: x mandatory;");
    expect(starterScreenCss).toContain("-webkit-line-clamp: unset;");
    expect(starterScreenCss).toContain("image-rendering: pixelated;");
    expect(starterScreenCss).toContain("@media (prefers-reduced-motion: reduce)");
  });
});

describe("Ceremonial StarterScreen showcase (#487)", () => {
  test("renders zero-scroll ceremonial container, archway pedestal, CreatureSprite scale 3, lineage lore plaque, and hero CTA", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    expect(html).toContain('data-starter-ceremony="zero-scroll"');
    expect(html).toContain("data-ancestra-starter-ceremony");
    expect(html).toContain("anc-ob-frame--starter");
    expect(html).toContain("anc-sr-archway");
    expect(html).toContain("anc-ob-pedestal-stage");
    expect(html).toContain("anc-ob-sunbeams");
    expect(html).toContain("anc-ob-aura-sparkles");

    // Crisp 16-bit scale-3 creature sprite with class body and 5 starting part layers
    expect(html).toContain('class="anc-creature-sprite anc-ob-pedestal-sprite"');
    expect(html).toContain('data-class-id="emberoth"');
    expect(html).toContain('data-scale="3"');
    expect(html).toContain("anc-creature--anim-idle");
    expect(html).toContain("/assets/creatures/emberoth/body.png");
    expect(html).toContain("/assets/creatures/emberoth/crown/ember-circlet.png");
    expect(html).toContain("/assets/creatures/emberoth/tail/spark-trail.png");

    // Ceremonial header, pills, official canon lineage lore plaque, and primary CTA
    expect(words).toContain("FIRST ANCESTRAL AWAKENED");
    expect(words).toContain("EMBEROTH");
    expect(words).toContain("Starter Companion");
    expect(words).toContain("In Your Team");
    expect(html).toContain("anc-class-badge--emberoth");
    expect(html).toContain('data-starter-lore-plaque="true"');
    expect(words).toContain(emberothClass.theme);
    expect(words).toContain("Strong vs Briaroth");
    expect(words).toContain("Weak vs Thalune");
    expect(words).toContain("Start playing");
  });

  test("renders all 5 starting skills as collectible root-class inspector SkillCards with full-text descriptions and zero metrics icons", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    // Tactile card hand wrapper for #482 3D tilt/fan-spread & #484 elemental audio hooks
    expect(html).toContain('data-card-hand="true"');

    // Exactly 5 collectible root-class inspector SkillCards, interactive, NO metrics icons
    expect(html.match(/data-skill-card="true"/g)).toHaveLength(5);
    expect(html.match(/data-size="inspector"/g)).toHaveLength(5);
    expect(html.match(/anc-skill-card--emberoth/g)).toHaveLength(5);
    expect(html.match(/anc-skill-card--interactive/g)).toHaveLength(5);
    expect(html.match(/data-class-emblem-badge="emberoth"/g)).toHaveLength(5);
    expect(html.match(/class="anc-skill-card__body"/g)).toHaveLength(5);
    expect(html.match(/class="anc-skill-card__desc"/g)).toHaveLength(5);

    // Must NOT render battle metrics icon trays
    expect(html).not.toContain('data-has-metrics="true"');
    expect(html).not.toContain('data-skill-metrics="true"');
    expect(html).not.toContain("anc-skill-card__metrics");

    // Real 16-bit skill card illustrations and full readable plain-English text for all 5 slots
    expect(html).toContain('src="/assets/skill-cards/emberoth/ember-circlet.png"');
    expect(html).toContain('src="/assets/skill-cards/emberoth/spark-glance.png"');
    expect(html).toContain('src="/assets/skill-cards/emberoth/ember-claws.png"');
    expect(html).toContain('src="/assets/skill-cards/emberoth/smoke-cloak.png"');
    expect(html).toContain('src="/assets/skill-cards/emberoth/spark-trail.png"');

    for (const skill of EMBEROTH_STARTER.skills) {
      expect(words).toContain(skill.name);
      expect(words).toContain(skill.description);
    }
  });

  test("prioritizes server skill description when provided and falls back to the part slot hint when blank", () => {
    const serverDescription = "Custom server copy.";
    expect(
      resolveStarterSkillDescription({ part: "crown", name: "Dew Drops", description: `  ${serverDescription}  ` }),
    ).toBe(serverDescription);

    const sparseStarter: Starter = {
      className: "Thalune",
      skills: [
        { part: "crown", name: "Dew Drops", description: "" },
        { part: "eyes", name: "Stream Gaze", description: "   " },
        { part: "arms", name: "Dew Ribbons", description: serverDescription },
        { part: "mantle", name: "Dew Veil", description: "" },
        { part: "tail", name: "Dew Trail", description: "" },
      ],
    };

    const cards = resolveStarterSkillCards(sparseStarter);
    expect(cards.map((c) => c.skillId)).toEqual(["dew-drops", "stream-gaze", "dew-ribbons", "dew-veil", "dew-trail"]);
    expect(cards[0].description).toBe(`${PART_SLOT_META.crown.label} skill. ${PART_SLOT_META.crown.roleHint}.`);
    expect(cards[1].description).toBe(`${PART_SLOT_META.eyes.label} skill. ${PART_SLOT_META.eyes.roleHint}.`);
    expect(cards[2].description).toBe(serverDescription);

    const html = renderToStaticMarkup(<StarterScreen starter={sparseStarter} onContinue={() => {}} />);
    const words = textOf(html);
    expect(words).toContain(`${PART_SLOT_META.crown.label} skill. ${PART_SLOT_META.crown.roleHint}.`);
    expect(words).toContain(`${PART_SLOT_META.tail.label} skill. ${PART_SLOT_META.tail.roleHint}.`);
    expect(words).toContain(serverDescription);
  });

  test("loads official lineage lore directly from each class file with zero em dashes across all classes", () => {
    for (const classFile of CLASS_FILES) {
      expect(resolveStarterLore(classFile.id)).toBe(classFile.theme);
    }

    for (const loreText of Object.values(CLASS_LINEAGE_LORE)) {
      expect(loreText).not.toContain("\u2014");
    }

    for (const starter of ALL_STARTER_SAMPLES) {
      const classId = starter.className.toLowerCase();
      const html = renderToStaticMarkup(<StarterScreen starter={starter} onContinue={() => {}} />);
      const words = textOf(html);

      expect(words).toContain(resolveStarterLore(classId));
      expect(words).not.toContain("\u2014");
      expect(html.match(/data-skill-card="true"/g)).toHaveLength(5);
    }
  });

  test("renders server-sent skill origins apart from mechanical descriptions, omits origins when absent, and matches Wanderyn creatures.md 1.6 (#501)", () => {
    const creaturesDoc = readFileSync(new URL("../../../../docs/design/creatures.md", import.meta.url), "utf8");
    expect(creaturesDoc).toContain(`"${WANDERYN_CLASS_STORY}"`);
    expect(resolveStarterLore("wanderyn")).toBe(WANDERYN_CLASS_STORY);

    const originByName = new Map<string, string>(
      CLASS_FILES.flatMap((classFile) => classFile.skills.map((skill) => [skill.name, skill.originStory] as const)),
    );

    const withServerOrigins = (starter: Starter): Starter => ({
      ...starter,
      skills: starter.skills.map((skill) => ({
        ...skill,
        ...({ originStory: originByName.get(skill.name) } as object),
      })) as Starter["skills"],
    });

    for (const starter of ALL_STARTER_SAMPLES) {
      const html = renderToStaticMarkup(<StarterScreen starter={withServerOrigins(starter)} onContinue={() => {}} />);
      const words = textOf(html);

      expect(html.match(/data-card-mode="lore"/g)).toHaveLength(5);
      expect(html.match(/data-skill-origin="true"/g)).toHaveLength(5);

      for (const skill of starter.skills) {
        const expectedDesc = skill.description ?? "";
        const expectedOrigin = originByName.get(skill.name)!;
        expect(expectedDesc).toBeTruthy();
        expect(expectedOrigin).toBeTruthy();
        expect(words).toContain(expectedDesc);
        expect(words).toContain(expectedOrigin);
        const escapedDesc = escapeHtml(expectedDesc);
        const escapedOrigin = escapeHtml(expectedOrigin);
        expect(html).toContain(`<span class="anc-skill-card__origin-text">${escapedOrigin}</span>`);
        // Effect appears strictly inside .anc-skill-card__body before the separate .anc-skill-card__origin block
        expect(html.indexOf(escapedDesc)).toBeLessThan(html.indexOf(escapedOrigin));
      }
      expect(words).not.toContain("\u2014");
    }

    // Without server-sent originStory, Starter Reveal renders zero origin plaques and leaks zero client-bundled origins (D-75)
    const noOriginHtml = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    expect(noOriginHtml).not.toContain('data-skill-origin="true"');
    expect(noOriginHtml).not.toContain('data-has-origin="true"');
    expect(noOriginHtml).not.toContain('class="anc-skill-card__origin"');
    for (const skill of EMBEROTH_STARTER.skills) {
      expect(noOriginHtml).not.toContain(escapeHtml(originByName.get(skill.name)!));
    }

    // Server-sent originStory renders only on skills that carry it; skills omitting it stay undefined
    const serverOrigin = "Server story for Dew Drops.";
    const customStarter: Starter = {
      className: "Thalune",
      skills: [
        {
          part: "crown",
          name: "Dew Drops",
          description: "Cold drops find gaps.",
          ...({ originStory: serverOrigin } as object),
        } as Starter["skills"][number],
        { part: "eyes", name: "Made-Up Eyes", description: "Custom test move." },
        { part: "arms", name: "Dew Ribbons", description: descriptionOf("dew-ribbons") },
        { part: "mantle", name: "Dew Veil", description: descriptionOf("dew-veil") },
        { part: "tail", name: "Dew Trail", description: descriptionOf("dew-trail") },
      ],
    };
    const resolved = resolveStarterSkillCards(customStarter);
    expect(resolved[0].originStory).toBe(serverOrigin);
    expect(resolved[1].originStory).toBeUndefined();
    expect(resolved[2].originStory).toBeUndefined();

    // Mobile snap-scroll slot width gives ample phone readability (~296px on 390px screens), with strict 4:3 artwork, unified auto height, and snug origin text
    expect(starterScreenCss).toContain("flex: 0 0 min(296px, 84vw);");
    expect(starterScreenCss).toContain("aspect-ratio: 4 / 3;");
    expect(starterScreenCss).toContain("height: auto !important;");
    expect(starterScreenCss).toContain("max-height: none !important;");
    expect(starterScreenCss).toContain(".anc-ob-skill-hand .anc-skill-card.anc-sr-lore-card .anc-skill-card__origin {\n  flex: 0 0 auto;\n}");
  });
});
