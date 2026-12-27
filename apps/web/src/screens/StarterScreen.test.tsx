import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import type { Starter } from "./CreatePlayerScreen";
import {
  CLASS_LINEAGE_LORE,
  resolveStarterLore,
  resolveStarterSkillCards,
  resolveStarterSkillDescription,
  STARTER_SKILL_DESCRIPTIONS,
  StarterScreen,
} from "./StarterScreen";
import { starterScreenCss } from "./starterScreenStyles";

const textOf = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const EMBEROTH_STARTER: Starter = {
  className: "Emberoth",
  skills: [
    {
      part: "crown",
      name: "Ember Circlet",
      description: "A ring of embers settles over every enemy, and they take more damage for a short time.",
    },
    {
      part: "eyes",
      name: "Spark Glance",
      description: "A sharp look throws a spark at one enemy, and this creature deals more damage for a short time.",
    },
    {
      part: "arms",
      name: "Ember Claws",
      description: "Hot claws hit one enemy and leave it burning.",
    },
    {
      part: "mantle",
      name: "Smoke Cloak",
      description: "Hits one enemy, then vanishes in smoke, so enemies cannot choose this creature for a turn.",
    },
    {
      part: "tail",
      name: "Spark Trail",
      description: "Races off in a shower of sparks. This creature is much faster for a few turns.",
    },
  ],
};

const ALL_STARTER_SAMPLES: readonly Starter[] = [
  EMBEROTH_STARTER,
  {
    className: "Gravorn",
    skills: [
      { part: "crown", name: "Pebble Ring", description: STARTER_SKILL_DESCRIPTIONS["pebble-ring"] },
      { part: "eyes", name: "Slate Stare", description: STARTER_SKILL_DESCRIPTIONS["slate-stare"] },
      { part: "arms", name: "Slate Blades", description: STARTER_SKILL_DESCRIPTIONS["slate-blades"] },
      { part: "mantle", name: "Pebble Coat", description: STARTER_SKILL_DESCRIPTIONS["pebble-coat"] },
      { part: "tail", name: "Slate Tail", description: STARTER_SKILL_DESCRIPTIONS["slate-tail"] },
    ],
  },
  {
    className: "Thalune",
    skills: [
      { part: "crown", name: "Dew Drops", description: STARTER_SKILL_DESCRIPTIONS["dew-drops"] },
      { part: "eyes", name: "Stream Gaze", description: STARTER_SKILL_DESCRIPTIONS["stream-gaze"] },
      { part: "arms", name: "Dew Ribbons", description: STARTER_SKILL_DESCRIPTIONS["dew-ribbons"] },
      { part: "mantle", name: "Dew Veil", description: STARTER_SKILL_DESCRIPTIONS["dew-veil"] },
      { part: "tail", name: "Dew Trail", description: STARTER_SKILL_DESCRIPTIONS["dew-trail"] },
    ],
  },
  {
    className: "Zephyrn",
    skills: [
      { part: "crown", name: "Breath Plume", description: STARTER_SKILL_DESCRIPTIONS["breath-plume"] },
      { part: "eyes", name: "Breeze Eyes", description: STARTER_SKILL_DESCRIPTIONS["breeze-eyes"] },
      { part: "arms", name: "Breath Fins", description: STARTER_SKILL_DESCRIPTIONS["breath-fins"] },
      { part: "mantle", name: "Breeze Scarf", description: STARTER_SKILL_DESCRIPTIONS["breeze-scarf"] },
      { part: "tail", name: "Breath Ribbon", description: STARTER_SKILL_DESCRIPTIONS["breath-ribbon"] },
    ],
  },
  {
    className: "Noctharn",
    skills: [
      { part: "crown", name: "Dusk Ears", description: STARTER_SKILL_DESCRIPTIONS["dusk-ears"] },
      { part: "eyes", name: "Shadow Stare", description: STARTER_SKILL_DESCRIPTIONS["shadow-stare"] },
      { part: "arms", name: "Dusk Claws", description: STARTER_SKILL_DESCRIPTIONS["dusk-claws"] },
      { part: "mantle", name: "Shadow Shroud", description: STARTER_SKILL_DESCRIPTIONS["shadow-shroud"] },
      { part: "tail", name: "Dusk Tail", description: STARTER_SKILL_DESCRIPTIONS["dusk-tail"] },
    ],
  },
  {
    className: "Briaroth",
    skills: [
      { part: "crown", name: "Seed Cap", description: STARTER_SKILL_DESCRIPTIONS["seed-cap"] },
      { part: "eyes", name: "Seed Eyes", description: STARTER_SKILL_DESCRIPTIONS["seed-eyes"] },
      { part: "arms", name: "Sprout Fists", description: STARTER_SKILL_DESCRIPTIONS["sprout-fists"] },
      { part: "mantle", name: "Sprout Cloak", description: STARTER_SKILL_DESCRIPTIONS["sprout-cloak"] },
      { part: "tail", name: "Sprout Tail", description: STARTER_SKILL_DESCRIPTIONS["sprout-tail"] },
    ],
  },
  {
    className: "Wanderyn",
    skills: [
      { part: "crown", name: "Spark Tuft", description: STARTER_SKILL_DESCRIPTIONS["spark-tuft"] },
      { part: "eyes", name: "Dew Eyes", description: STARTER_SKILL_DESCRIPTIONS["dew-eyes"] },
      { part: "arms", name: "Pebble Knuckles", description: STARTER_SKILL_DESCRIPTIONS["pebble-knuckles"] },
      { part: "mantle", name: "Breath Wisps", description: STARTER_SKILL_DESCRIPTIONS["breath-wisps"] },
      { part: "tail", name: "Seed Rattle", description: STARTER_SKILL_DESCRIPTIONS["seed-rattle"] },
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
    expect(words).toContain(CLASS_LINEAGE_LORE.emberoth);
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

  test("falls back to canonical starter skill descriptions from content/classes when payload omits description", () => {
    const sparseStarter: Starter = {
      className: "Thalune",
      skills: [
        { part: "crown", name: "Dew Drops", description: "" },
        { part: "eyes", name: "Stream Gaze", description: "   " },
        { part: "arms", name: "Dew Ribbons", description: "" },
        { part: "mantle", name: "Dew Veil", description: "" },
        { part: "tail", name: "Dew Trail", description: "" },
      ],
    };

    const cards = resolveStarterSkillCards(sparseStarter);
    expect(cards.map((c) => c.skillId)).toEqual(["dew-drops", "stream-gaze", "dew-ribbons", "dew-veil", "dew-trail"]);
    expect(cards[0].description).toBe(STARTER_SKILL_DESCRIPTIONS["dew-drops"]);
    expect(cards[1].description).toBe(STARTER_SKILL_DESCRIPTIONS["stream-gaze"]);

    const html = renderToStaticMarkup(<StarterScreen starter={sparseStarter} onContinue={() => {}} />);
    const words = textOf(html);
    expect(words).toContain(STARTER_SKILL_DESCRIPTIONS["dew-drops"]);
    expect(words).toContain(STARTER_SKILL_DESCRIPTIONS["dew-trail"]);

    // Server description still wins whenever provided
    expect(
      resolveStarterSkillDescription({ part: "crown", name: "Dew Drops", description: "Custom server copy." }, "dew-drops"),
    ).toBe("Custom server copy.");
  });

  test("renders official canon lineage lore and zero em dashes across all First Six classes and Wanderyn", () => {
    expect(Object.keys(STARTER_SKILL_DESCRIPTIONS)).toHaveLength(60);

    for (const loreText of Object.values(CLASS_LINEAGE_LORE)) {
      expect(loreText).not.toContain("\u2014");
    }
    for (const desc of Object.values(STARTER_SKILL_DESCRIPTIONS)) {
      expect(desc).not.toContain("\u2014");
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
});
