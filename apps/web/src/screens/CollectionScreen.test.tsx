import { readFileSync } from "node:fs";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import briarothClass from "../../../../content/classes/briaroth.json";
import emberothClass from "../../../../content/classes/emberoth.json";
import gravornClass from "../../../../content/classes/gravorn.json";
import noctharnClass from "../../../../content/classes/noctharn.json";
import thaluneClass from "../../../../content/classes/thalune.json";
import zephyrnClass from "../../../../content/classes/zephyrn.json";
import type { api } from "../../../../convex/_generated/api";
import { battleScreenCss } from "./battleScreenStyles";
import { WANDERYN_CLASS_STORY } from "./classLore";
import { ALL_LOCKED, CLASS_LORE, CollectionScreen, EMPTY_TEAM, lookupClassLore, teamAfterPress } from "./CollectionScreen";

// The screen only shows what the server sends, so the server's answer is stubbed here.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type Answer = FunctionReturnType<typeof api.creatures.list> | undefined;
const serverSays = (answer: Answer) => vi.mocked(useQuery).mockReturnValue(answer);
const page = () => renderToStaticMarkup(<CollectionScreen />);
/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const words = () => page().replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
beforeEach(() => vi.mocked(useQuery).mockReset());

type Creature = NonNullable<Answer>[number];
type Part = Creature["parts"][number];

// MADE-UP TEST CONTENT, in the shape the server sends.
const part = (name: Part["part"], details: Partial<Part> = {}): Part => ({
  part: name,
  skillId: `made-up-${name}`,
  skill: { name: `Made-up ${name} skill`, effects: [{ effect: "strike", strength: 30 }] },
  ex: false,
  exPoints: 0,
  exPointsNeeded: 100,
  ...details,
});
const parts = (details: Partial<Record<Part["part"], Partial<Part>>> = {}): Part[] =>
  (["crown", "eyes", "arms", "mantle", "tail"] as const).map((name) => part(name, details[name]));

const madeUp: Creature = {
  id: "creature-1" as Creature["id"],
  origin: "captured",
  readable: true,
  classId: "made-up-class",
  className: "Made-up Class",
  matchingParts: 4,
  purity: 0.8,
  stats: { health: 110, attack: 10, defense: 10.35, speed: 20, luck: 0.1 },
  teamHealingShare: 0,
  locked: null,
  teamPosition: null,
  parts: parts({
    arms: { ex: true, exPoints: 100 },
    mantle: { exPoints: 35, skill: { name: "Made-up shell", effects: [{ effect: "shield", strength: 25, turns: 2 }, { effect: "cleanse" }] } },
  }),
};

test("while the server has not answered, the screen says it is loading", () => {
  serverSays(undefined);
  expect(words()).toContain("Loading…");
});

test("a player with no creatures is told so in plain words", () => {
  serverSays([]);
  expect(words()).toContain("You do not own any creatures yet.");
});

test("a creature card shows its class, purity with the count, its stats and where it came from", () => {
  serverSays([madeUp]);
  const text = words();
  expect(text).toContain("Made-up Class");
  expect(text).toContain("Purity 80% (4 of 5 parts)");
  expect(text).toContain("Health 110, Attack 10, Defense 10.35, Speed 20, Luck 10%");
  expect(text).toContain("Captured");
  expect(text).not.toContain("Heals its team");
});

test("each of the five parts shows its skill and what the skill does", () => {
  serverSays([madeUp]);
  const text = words();
  for (const name of ["Crown", "Eyes", "Arms", "Mantle", "Tail"]) expect(text).toContain(`${name}:`);
  expect(text).toContain("Made-up crown skill");
  expect(text).toContain("Strike, strength 30");
  expect(text).toContain("Made-up shell");
  expect(text).toContain("Shield 25 for 2 turns plus Cleanse");
});

test("each skill says what it does in its own words, and an EX one what EX adds", () => {
  const effects: NonNullable<Part["skill"]>["effects"] = [{ effect: "strike", strength: 30 }];
  serverSays([
    {
      ...madeUp,
      parts: parts({
        crown: { skill: { name: "Made-up drizzle", description: "It rains.", effects } },
        arms: { ex: true, exPoints: 100, skill: { name: "Made-up pour", description: "It pours.", exDescription: "It floods.", effects } },
      }),
    },
  ]);
  expect(words()).toContain("Crown: Made-up drizzle Strike, strength 30 It rains.");
  expect(words()).toContain("Arms: Made-up pour EX Strike, strength 30 It pours. EX: It floods.");
});

test("an EX gene has an EX mark and no bar, and every other gene has a bar of its EX progress", () => {
  serverSays([madeUp]);
  const html = page();
  expect(html.match(/anc-badge--ex/g)).toHaveLength(1);
  expect(html.match(/role="progressbar"/g)).toHaveLength(4);
  expect(html).not.toContain('aria-label="Arms EX progress"');
  expect(html).toMatch(/aria-label="Mantle EX progress"[^>]*aria-valuemax="100"[^>]*aria-valuenow="35"/);
  expect(words()).toContain("35 / 100");
});

test("a Wanderyn and a team healer are shown as the server describes them", () => {
  serverSays([
    { ...madeUp, classId: "wanderyn", className: "Wanderyn", matchingParts: 0, purity: 0, origin: "bred" },
    { ...madeUp, id: "creature-2" as Creature["id"], origin: "starter", teamHealingShare: 0.12 },
  ]);
  const text = words();
  expect(text).toContain("Wanderyn");
  expect(text).toContain("Purity 0% (0 of 5 parts)");
  expect(text).toContain("Bred");
  expect(text).toContain("Starter");
  expect(text).toContain("Heals its team for 12% of the damage it deals.");
});

test("a creature with a missing skill is still shown, without a class or stats", () => {
  serverSays([
    {
      id: madeUp.id,
      origin: "captured",
      readable: false,
      locked: null,
      teamPosition: null,
      parts: parts({ tail: { skill: null, exPoints: 40 } }),
    },
  ]);
  const text = words();
  expect(text).toContain("its class and stats cannot be shown until its missing skill is back");
  expect(text).toContain("Tail: Unknown skill");
  expect(text).toContain("Made-up crown skill");
  expect(text).not.toContain("Purity");
  expect(text).not.toContain("Health");
});

/** A made-up creature of its own class, with the place in the team the server gave it. */
const called = (className: string, teamPosition: number | null): Creature => ({
  ...madeUp,
  id: `creature-${className}` as Creature["id"],
  className,
  teamPosition,
});
/** Every team button on the page: what it says and whether it can be pressed. */
const buttons = () => allButtons().filter(({ label }) => label.includes("team"));
const allButtons = () =>
  [...page().matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map(([, attributes, label]) => ({
    label,
    disabled: /\sdisabled(=|\s|$)/.test(attributes),
  }));

test("a player who has not chosen a team is told so, and can add any creature", () => {
  serverSays([called("Alder", null), called("Birch", null)]);
  const text = words();
  expect(text).toContain("Your team");
  expect(text).toContain("Your team is empty. Choose a creature below that can fight before you walk on.");
  expect(text).not.toContain("In your team");
  expect(buttons()).toEqual([
    { label: "Add to team", disabled: false },
    { label: "Add to team", disabled: false },
  ]);
});

test("the team is shown at the top in the order chosen, whatever order the creatures are listed in", () => {
  serverSays([called("Alder", 2), called("Birch", null), called("Cedar", 1)]);
  const text = words();
  expect(text).not.toContain("Your team is empty. Choose a creature below that can fight before you walk on.");
  expect(text).toMatch(/Your team 1\. Cedar Captured 2\. Alder Captured /);
  // The team comes before the first creature card.
  expect(text.indexOf("2. Alder")).toBeLessThan(text.indexOf("Purity"));
  expect(text).toContain("In your team, place 1");
  expect(text).toContain("In your team, place 2");
  expect(buttons()).toEqual([
    { label: "Take out of team", disabled: false },
    { label: "Add to team", disabled: false },
    { label: "Take out of team", disabled: false },
  ]);
  expect(text).not.toContain("Your team is full");
});

test("with a full team, adding is switched off with the reason, and taking out still works", () => {
  serverSays([called("Alder", 3), called("Birch", null), called("Cedar", 1), called("Dogwood", 2), called("Elm", null)]);
  const text = words();
  expect(text).toMatch(/Your team 1\. Cedar Captured 2\. Dogwood Captured 3\. Alder Captured /);
  expect(buttons()).toEqual([
    { label: "Take out of team", disabled: false },
    { label: "Add to team", disabled: true },
    { label: "Take out of team", disabled: false },
    { label: "Take out of team", disabled: false },
    { label: "Add to team", disabled: true },
  ]);
  expect(text.match(/Your team is full\. Take a creature out to add this one\./g)).toHaveLength(2);
});

test("a creature with a missing skill can still be in the team", () => {
  serverSays([{ id: madeUp.id, origin: "starter", readable: false, locked: null, teamPosition: 1, parts: parts({ tail: { skill: null } }) }]);
  expect(words()).toMatch(/Your team 1\. Creature Starter /);
  expect(buttons()).toEqual([{ label: "Take out of team", disabled: false }]);
});

test("a press asks for the team without that creature if it was in, and with it at the end if it was not", () => {
  const [a, b, c] = ["a", "b", "c"] as Creature["id"][];
  expect(teamAfterPress([a, b], c)).toEqual([a, b, c]);
  expect(teamAfterPress([a, b, c], b)).toEqual([a, c]);
  expect(teamAfterPress([], a)).toEqual([a]);
  // Taking out the last one asks for an empty team, which the server refuses with its own message.
  expect(teamAfterPress([a], a)).toEqual([]);
});

test("every creature can be named, and one with a name is shown by it, with its class, and can have it cleared", () => {
  serverSays([{ ...called("Alder", 1), name: "Mossy" }, called("Birch", null)]);
  const text = words();
  expect(text).toMatch(/Your team 1\. Mossy \(Alder\) Captured /);
  expect(text).toContain("Mossy (Alder) Captured Purity");
  expect(text).toContain("Birch Captured Purity");
  const html = page();
  expect(html.match(/<input[^>]*>/g)).toEqual([
    expect.stringMatching(/maxLength="24".*value="Mossy"/i),
    expect.stringMatching(/maxLength="24".*value=""/i),
  ]);
  expect(allButtons().map(({ label }) => label)).toEqual(["Take out of team", "Save name", "Clear name", "Add to team", "Save name"]);
  expect(html).toContain('aria-label="Clear name of Mossy (Alder)"');
});

test("a creature with a name and a missing skill keeps its name", () => {
  serverSays([{ id: madeUp.id, name: "Mossy", origin: "starter", readable: false, locked: null, teamPosition: null, parts: parts({ tail: { skill: null } }) }]);
  expect(words()).toContain("Mossy (Creature)");
});

test("a locked creature says so with the level it needs, and cannot be added to the team", () => {
  const locked = "This creature is locked. You can use it again at total level 10.";
  const button = () => page().match(/<button[^>]*>(?=Add to team<)/)![0];
  serverSays([{ ...madeUp, locked }]);
  expect(words()).toContain("Captured Locked");
  expect(words()).toContain(locked);
  expect(button()).toMatch(/ disabled/);
  expect(words()).toContain(ALL_LOCKED);
  serverSays([madeUp]);
  expect(words()).not.toContain("Locked");
  expect(button()).not.toMatch(/ disabled/);
  expect(words()).toContain(EMPTY_TEAM);
});

test("every real Ancestra class has official lineage lore without em dashes, and CreatureCard displays lore, stat chips, and full-text SkillCards", () => {
  for (const [classId, lore] of Object.entries(CLASS_LORE)) {
    expect(lookupClassLore(classId)).toBe(lore);
    expect(lore).not.toContain("\u2014");
  }
  expect(lookupClassLore("made-up-class")).toBeNull();

  const emberoth: Creature = {
    ...madeUp,
    classId: "emberoth",
    className: "Emberoth",
    parts: parts({
      crown: {
        skillId: "sunfire-halo",
        skill: {
          name: "Sunfire Halo",
          effects: [{ effect: "sweep", strength: 22 }],
          description: "Scorches all wild foes in a ring of sunlit flame.",
        },
      },
      arms: {
        skillId: "flame-whip",
        ex: true,
        exPoints: 100,
        skill: {
          name: "Flame Whip",
          effects: [{ effect: "strike", strength: 30 }],
          description: "Lashes one enemy with fire.",
          exDescription: "Leaves a hotter burn.",
        },
      },
    }),
  };

  serverSays([emberoth]);
  const html = page();
  const text = words();

  // Official Fire lineage lore blurb rendered cleanly inside the card
  expect(html).toContain('data-class-lore="emberoth"');
  expect(text).toContain(CLASS_LORE.emberoth);

  // Compact visual RPG stat chips (HP, ATK, DEF, SPD, LCK) rendered cleanly alongside accessible summary
  expect(html).toContain('data-stat-chips="true"');
  expect(html).toContain("anc-col-stat-chip--hp");
  expect(html).toContain("anc-col-stat-chip--atk");
  expect(html).toContain("anc-col-stat-chip--def");
  expect(html).toContain("anc-col-stat-chip--spd");
  expect(html).toContain("anc-col-stat-chip--luck");

  // All 5 body parts render collectible root-class SkillCards with full readable plain-English text (not icons-only metrics)
  expect(html).toContain('data-collection-skill-cards="true"');
  expect(html.match(/data-skill-card="true"/g)).toHaveLength(5);
  expect(html).toContain("anc-skill-card--inspector");
  expect(html).toContain("anc-skill-card--emberoth");
  expect(html).toContain('src="/assets/skill-cards/emberoth/sunfire-halo.png"');
  expect(html).toContain('src="/assets/skill-cards/emberoth/flame-whip.png"');
  expect(html).not.toContain('data-has-metrics="true"');
  expect(html).toContain("Scorches all wild foes in a ring of sunlit flame.");
  expect(html).toContain("Lashes one enemy with fire. EX: Leaves a hotter burn.");
  expect(text).not.toContain("\u2014");
});

test("Team screen shows updated class stories from content/classes/*.json, Wanderyn matching creatures.md 1.6, and separated skill origins (#501)", () => {
  const firstSixFiles = [
    emberothClass,
    gravornClass,
    thaluneClass,
    zephyrnClass,
    noctharnClass,
    briarothClass,
  ] as const;

  for (const classFile of firstSixFiles) {
    expect(CLASS_LORE[classFile.id as keyof typeof CLASS_LORE]).toBe(classFile.theme);
    expect(lookupClassLore(classFile.id)).toBe(classFile.theme);
  }

  // Wanderyn story must match docs/design/creatures.md section 1.6 verbatim
  const creaturesDoc = readFileSync(new URL("../../../../docs/design/creatures.md", import.meta.url), "utf8");
  expect(creaturesDoc).toContain(`"${WANDERYN_CLASS_STORY}"`);
  expect(CLASS_LORE.wanderyn).toBe(WANDERYN_CLASS_STORY);
  expect(lookupClassLore("wanderyn")).toBe(WANDERYN_CLASS_STORY);

  const sunfireHalo = emberothClass.skills.find((s) => s.id === "sunfire-halo")!;
  const flameWhip = emberothClass.skills.find((s) => s.id === "flame-whip")!;
  const serverOrigin = "Server-supplied origin story renders cleanly once #500 ships.";

  const emberothWithOrigins: Creature = {
    ...madeUp,
    id: "creature-emberoth" as Creature["id"],
    classId: "emberoth",
    className: "Emberoth",
    parts: parts({
      crown: {
        skillId: "sunfire-halo",
        skill: {
          name: "Sunfire Halo",
          effects: [{ effect: "sweep", strength: 22 }],
          description: sunfireHalo.description,
          ...({ originStory: sunfireHalo.originStory } as object),
        } as NonNullable<Part["skill"]>,
      },
      eyes: {
        skillId: "spark-glance",
        skill: {
          name: "Spark Glance",
          effects: [{ effect: "strike", strength: 19 }],
          description: "A sharp look throws a spark at one enemy.",
          ...({ originStory: serverOrigin } as object),
        } as NonNullable<Part["skill"]>,
      },
      // Canonical skill whose server payload omits originStory must NOT fabricate or leak one client-side (D-75)
      arms: {
        skillId: "flame-whip",
        skill: {
          name: "Flame Whip",
          effects: [{ effect: "strike", strength: 30 }],
          description: flameWhip.description,
        },
      },
    }),
  };

  const wanderynCreature: Creature = {
    ...madeUp,
    id: "creature-wanderyn" as Creature["id"],
    classId: "wanderyn",
    className: "Wanderyn",
    matchingParts: 0,
    purity: 0,
    parts: parts(),
  };

  serverSays([emberothWithOrigins, wanderynCreature]);
  const html = page();
  const text = words();

  // Updated class stories (Emberoth from emberoth.json + Wanderyn from creatures.md 1.6)
  expect(html).toContain('data-class-lore="emberoth"');
  expect(text).toContain("Ancestral Story");
  expect(text).toContain(emberothClass.theme);
  expect(html).toContain('data-class-lore="wanderyn"');
  expect(text).toContain(WANDERYN_CLASS_STORY);

  // Large lore SkillCards show server-sent origin separated from mechanical description
  expect(html).toContain('data-card-mode="lore"');
  expect(html).toContain('data-skill-origin="true"');
  expect(html).toContain(`<span class="anc-skill-card__origin-text">${sunfireHalo.originStory}</span>`);
  expect(html).toContain(`<span class="anc-skill-card__origin-text">${serverOrigin}</span>`);
  expect(html.indexOf(sunfireHalo.description)).toBeLessThan(html.indexOf(sunfireHalo.originStory));

  // Skills without server-sent originStory (even canonical skills like flame-whip) never render or leak origin text
  expect(html).not.toContain(flameWhip.originStory);
  expect(html.match(/data-skill-origin="true"/g)).toHaveLength(2);

  // Team phone layout defaults to single full-width column below 540px, with unified auto-height cards, strict 4:3 artwork, snug origin text, and non-overlapping footer
  expect(battleScreenCss).toContain(".anc-col-parts {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);");
  expect(battleScreenCss).toContain("flex: 1 0 auto;\n  height: auto !important;\n  max-height: none !important;");
  expect(battleScreenCss).toContain(".anc-col-part__card .anc-skill-card__art {\n  flex: 0 0 auto;\n  aspect-ratio: 4 / 3;\n  width: 100%;\n  height: auto;\n  min-height: 0;");
  expect(battleScreenCss).toContain(".anc-col-part__card .anc-skill-card__origin {\n  flex: 0 0 auto;\n}");
  expect(battleScreenCss).toContain(".anc-col-card__footer {\n  margin: 12px 0 0;");
  expect(text).not.toContain("\u2014");
});
