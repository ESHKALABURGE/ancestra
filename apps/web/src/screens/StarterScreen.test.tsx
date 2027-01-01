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
  SkillWords,
  StarterScreen,
} from "./StarterScreen";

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
      { part: "arms", name: "Slate Blades", description: descriptionOf("slate-blades") },
      { part: "mantle", name: "Pebble Coat", description: descriptionOf("pebble-coat") },
      { part: "tail", name: "Slate Tail", description: descriptionOf("slate-tail") },
    ],
  },
  {
    className: "Thalune",
    skills: [
      { part: "crown", name: "Dew Drops", description: descriptionOf("dew-drops") },
      { part: "arms", name: "Dew Ribbons", description: descriptionOf("dew-ribbons") },
      { part: "mantle", name: "Dew Veil", description: descriptionOf("dew-veil") },
      { part: "tail", name: "Dew Trail", description: descriptionOf("dew-trail") },
    ],
  },
  {
    className: "Zephyrn",
    skills: [
      { part: "crown", name: "Breath Plume", description: descriptionOf("breath-plume") },
      { part: "arms", name: "Breath Fins", description: descriptionOf("breath-fins") },
      { part: "mantle", name: "Breeze Scarf", description: descriptionOf("breeze-scarf") },
      { part: "tail", name: "Breath Ribbon", description: descriptionOf("breath-ribbon") },
    ],
  },
  {
    className: "Noctharn",
    skills: [
      { part: "crown", name: "Dusk Ears", description: descriptionOf("dusk-ears") },
      { part: "arms", name: "Dusk Claws", description: descriptionOf("dusk-claws") },
      { part: "mantle", name: "Shadow Shroud", description: descriptionOf("shadow-shroud") },
      { part: "tail", name: "Dusk Tail", description: descriptionOf("dusk-tail") },
    ],
  },
  {
    className: "Briaroth",
    skills: [
      { part: "crown", name: "Seed Cap", description: descriptionOf("seed-cap") },
      { part: "arms", name: "Sprout Fists", description: descriptionOf("sprout-fists") },
      { part: "mantle", name: "Sprout Cloak", description: descriptionOf("sprout-cloak") },
      { part: "tail", name: "Sprout Tail", description: descriptionOf("sprout-tail") },
    ],
  },
  {
    className: "Wanderyn",
    skills: [
      { part: "crown", name: "Spark Tuft", description: descriptionOf("spark-tuft") },
      { part: "arms", name: "Pebble Knuckles", description: descriptionOf("pebble-knuckles") },
      { part: "mantle", name: "Breath Wisps", description: descriptionOf("breath-wisps") },
      { part: "tail", name: "Seed Rattle", description: descriptionOf("seed-rattle") },
    ],
  },
];

describe("StarterScreen (#487)", () => {
  test("shows the creature with its class body, its own four parts, its story, and one button", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    expect(html).toContain('data-class-id="emberoth"');
    expect(html).toContain("anc-creature--anim-idle");
    expect(html).toContain("/assets/creatures/emberoth/body.png");
    expect(html).toContain("/assets/creatures/emberoth/crown/ember-circlet.png");
    expect(html).toContain("/assets/creatures/emberoth/tail/spark-trail.png");
    expect(words).toContain("Emberoth");
    expect(words).toContain("It is in your team already.");
    expect(words).toContain(emberothClass.theme);
    expect(words).toContain("Start playing");
  });

  test("shows all four skills as cards of their class, each a button that says what it does, without battle numbers", () => {
    const html = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    const words = textOf(html);

    expect(html.match(/data-skill-card="true"/g)).toHaveLength(4);
    expect(html.match(/data-size="inspector"/g)).toHaveLength(4);
    // The tall kind of card grows with its words, so four of them would stand there in different sizes.
    expect(html).not.toContain('data-card-mode="lore"');
    expect(html.match(/anc-skill-card--emberoth/g)).toHaveLength(4);
    expect(html.match(/class="anc-skill-card__desc"/g)).toHaveLength(4);
    expect(html.match(/class="anc-slot" aria-pressed="false"/g)).toHaveLength(4);

    expect(html).not.toContain('data-has-metrics="true"');
    expect(html).not.toContain('data-skill-metrics="true"');
    expect(html).not.toContain("anc-skill-card__metrics");

    for (const picture of ["ember-circlet", "ember-claws", "smoke-cloak", "spark-trail"]) {
      expect(html).toContain(`src="/assets/skill-cards/emberoth/${picture}.png"`);
    }
    for (const skill of EMBEROTH_STARTER.skills) {
      expect(words).toContain(skill.name);
      expect(words).toContain(skill.description);
      expect(html).toContain(`${skill.name}. ${escapeHtml(skill.description ?? "")}"`);
    }
  });

  test("a card says in short what the skill does, however long its own words are, and a long name is written smaller", () => {
    const long = "A flat stone skips across one enemy, hit after hit, and it hits harder when that enemy is already slowed.";
    const [first, ...others] = EMBEROTH_STARTER.skills;
    const starter: Starter = { ...EMBEROTH_STARTER, skills: [{ ...first!, name: "Overflowing Riverkeepers", description: long, target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }] }, ...others] };
    const html = renderToStaticMarkup(<StarterScreen starter={starter} onContinue={() => {}} />);

    expect(html).toMatch(/class="anc-skill-card__desc"[^>]*>Hits 1 enemy\.</);
    expect(html).not.toContain(`>${long}<`);
    expect(html).toContain(`${long}"`); // for a screen reader, and in the panel once the card is pressed
    expect(html.match(/class="anc-skill-card__name" data-long="true"/g)).toHaveLength(1);
    expect(html.match(/class="anc-mini__name" data-long="true"/g)).toHaveLength(1);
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
        { part: "arms", name: "Dew Ribbons", description: "   " },
        { part: "mantle", name: "Dew Veil", description: serverDescription },
        { part: "tail", name: "Dew Trail", description: "" },
      ],
    };

    const cards = resolveStarterSkillCards(sparseStarter);
    expect(cards.map((c) => c.skillId)).toEqual(["dew-drops", "dew-ribbons", "dew-veil", "dew-trail"]);
    expect(cards[0].description).toBe(`${PART_SLOT_META.crown.label} skill. ${PART_SLOT_META.crown.roleHint}.`);
    expect(cards[1].description).toBe(`${PART_SLOT_META.arms.label} skill. ${PART_SLOT_META.arms.roleHint}.`);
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
      expect(html.match(/data-skill-card="true"/g)).toHaveLength(4);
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
      const cards = resolveStarterSkillCards(withServerOrigins(starter));
      expect(cards).toHaveLength(4);
      cards.forEach((card, i) => {
        // What a skill does and where it comes from are read apart, in that order, once it is pressed.
        const html = renderToStaticMarkup(<SkillWords card={card} />);
        const does = escapeHtml(starter.skills[i].description ?? "");
        const story = escapeHtml(originByName.get(starter.skills[i].name)!);
        expect(does).toBeTruthy();
        expect(story).toBeTruthy();
        expect(html).toContain(`<p>${does}</p>`);
        expect(html).toContain(`data-skill-origin="true">${story}</p>`);
        expect(html.indexOf(does)).toBeLessThan(html.indexOf(story));
        expect(html).not.toContain("\u2014");
      });
    }

    // Without server-sent originStory, Starter Reveal renders zero origin plaques and leaks zero client-bundled origins (D-75)
    const noOriginHtml = renderToStaticMarkup(<StarterScreen starter={EMBEROTH_STARTER} onContinue={() => {}} />);
    expect(noOriginHtml).not.toContain('data-skill-origin="true"');
    expect(noOriginHtml).not.toContain('data-has-origin="true"');
    expect(noOriginHtml).not.toContain('class="anc-skill-card__origin"');
    for (const card of resolveStarterSkillCards(EMBEROTH_STARTER)) {
      expect(renderToStaticMarkup(<SkillWords card={card} />)).not.toContain("data-skill-origin");
    }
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
        { part: "arms", name: "Made-Up Arms", description: "Custom test move." },
        { part: "mantle", name: "Dew Veil", description: descriptionOf("dew-veil") },
        { part: "tail", name: "Dew Trail", description: descriptionOf("dew-trail") },
      ],
    };
    const resolved = resolveStarterSkillCards(customStarter);
    expect(resolved[0].originStory).toBe(serverOrigin);
    expect(resolved[1].originStory).toBeUndefined();
    expect(resolved[2].originStory).toBeUndefined();
  });
});
