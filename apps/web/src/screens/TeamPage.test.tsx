import { readFileSync } from "node:fs";
import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SkillEffect } from "../../../../packages/contracts/src/index.ts";
import { called, madeUpCreature, madeUpPart, madeUpParts } from "./creature.testkit";
import { CLASS_STORIES, lookupClassStory, WANDERYN_CLASS_STORY } from "./classLore";
import { CreatureDetails, TEAM_FULL, type CreatureDetailsProps } from "./CreatureDetails";
import type { OwnCreature } from "./CreatureLook";
import { cardOf } from "./skillCardOf";
import { fullWords, MOST_FACTS, shortWords, skillFacts } from "./skillFacts";
import { SkillPage } from "./SkillPage";
import { teamAfterPress, teamIn } from "./teamChoice";
import { ALL_LOCKED, EMPTY_TEAM } from "./teamChoice";
import { pressOpens, TeamPage } from "./TeamPage";
import { TeamScreen } from "./TeamScreen";
import { creatureLookCss } from "../ui-kit/creatureLook";
import { teamScreenCss } from "./teamScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));
const serverSays = (answer: OwnCreature[] | undefined) => vi.mocked(useQuery).mockReturnValue(answer);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

const read = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const page = () => renderToStaticMarkup(<TeamPage onCollection={vi.fn()} onFamily={vi.fn()} />);
const details = (more: Partial<CreatureDetailsProps> = {}) =>
  renderToStaticMarkup(
    <CreatureDetails creature={madeUpCreature} full={false} sending={false} message={null} onTeam={vi.fn()} onName={vi.fn()} onFamily={vi.fn()} onClose={vi.fn()} {...more} />,
  );
const button = (html: string, words: string) => html.match(new RegExp(`<button[^>]*>(?=${words}<)`))?.[0];

describe("the Team page", () => {
  test("says that it is loading, that there are no creatures, that nobody is chosen, or that all are locked", () => {
    serverSays(undefined);
    expect(read(page())).toContain("Loading…");
    serverSays([]);
    expect(read(page())).toContain("You do not own any creatures yet.");
    serverSays([called("Alder", null)]);
    expect(read(page())).toContain(EMPTY_TEAM);
    expect(button(page(), "Choose")).toBeDefined();
    serverSays([called("Alder", null, { locked: "This creature is locked." })]);
    expect(read(page())).toContain(ALL_LOCKED);
  });

  test("shows the first of the team in front, whatever order the server lists them in, and the others next to it", () => {
    const creatures = [called("Alder", 2), called("Birch", null), called("Cedar", 1)];
    expect(teamIn(creatures).map(({ name }) => name)).toEqual(["Cedar", "Alder"]);
    serverSays(creatures);
    const html = page();
    expect(html).toMatch(/<h2>Cedar<\/h2>/);
    expect(html.match(/aria-label="Cedar \(Emberoth\)" aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Alder (Emberoth)" aria-pressed="false"');
    expect(html).not.toContain("Birch");
    expect(html).toContain("Empty place, choose a creature");
  });

  test("the family tree of the one in front can be opened, here and from its details", () => {
    serverSays([called("Alder", 1), called("Birch", 2)]);
    expect(page().match(/aria-label="Family tree of [^"]*"/g)).toEqual(['aria-label="Family tree of Alder (Emberoth)"']);
    expect(read(details())).toContain("Family tree");
  });

  test("the numbers are the server's own", () => {
    serverSays([called("Alder", 1)]);
    expect(read(page())).toContain("110 Health 10 Attack 10 Defense 20 Speed 10% Luck");
    expect(page()).toContain('aria-label="4 of 4 parts"');
  });

  test("every card can be pressed and says its part, name and what it does", () => {
    serverSays([
      called("Alder", 1, {
        parts: madeUpParts({ arms: { ex: true, exPoints: 100 }, mantle: { exPoints: 35, skill: { name: "Shell", target: "self", effects: [{ effect: "shield", strength: 25, turns: 2 }] } } }),
      }),
    ]);
    const html = page();
    expect(html.match(/class="anc-slot[ "]/g)).toHaveLength(4);
    expect(html).toContain('aria-label="Crown: Made-up crown skill. Hits 1 enemy for 30."');
    expect(html).toContain('aria-label="Arms: Made-up arms skill, EX. Hits 1 enemy for 30."');
    expect(html).toContain('aria-label="Mantle: Shell. Shields itself from 25 for 2 rounds."');
    expect(read(html)).toContain("EX 35 / 100");
  });

  test("a creature with a missing skill is safe: it is shown without class or stats, and the skill says that it is missing", () => {
    const { classId: _, className: __, stats: ___, ...rest } = madeUpCreature;
    serverSays([{ ...rest, readable: false, teamPosition: 1, parts: madeUpParts({ tail: { skill: null } }) } as OwnCreature]);
    const text = read(page());
    expect(text).toContain("its class and stats cannot be shown until its missing skill is back");
    expect(text).toContain("Unknown skill");
    expect(text).not.toContain("Health");
  });

  test("on a phone the first press reads a card and the second opens it, on a computer a press opens it", () => {
    expect(pressOpens(true, 0, 2)).toBe(false);
    expect(pressOpens(true, 2, 2)).toBe(true);
    expect(pressOpens(false, 0, 2)).toBe(true);
  });

  test("on a phone nothing waits for a mouse: the tip is gone and the words stand below the cards", () => {
    const phone = teamScreenCss.split("@media (max-width: 767.98px)")[1]!;
    expect(creatureLookCss.split("@media (max-width: 767.98px)")[1]).toMatch(/\.anc-tip \{ display: none/);
    expect(phone).toMatch(/\.anc-strip \{ display: grid/);
    expect(creatureLookCss).toContain("@media (hover: hover) and (min-width: 768px)");
    // The words below the cards are for a phone alone.
    expect(teamScreenCss.split("@media (max-width: 767.98px)")[0]).toContain(".anc-strip { display: none; }");
    serverSays([called("Alder", 1)]);
    expect(page()).toMatch(/class="anc-strip"><span><b>Made-up crown skill<\/b>Hits 1 enemy for 30\./);
  });

  test("there are three pages behind the tabs, and Team is first", () => {
    serverSays([called("Alder", 1)]);
    const html = renderToStaticMarkup(<TeamScreen />);
    expect([...html.matchAll(/<button type="button" aria-pressed="(\w+)">([^<]+)</g)].map(([, on, label]) => [label, on])).toEqual([
      ["Team", "true"],
      ["Collection", "false"],
      ["Breeding", "false"],
    ]);
    expect(read(html)).not.toContain("\u2014");
  });
});

describe("one card", () => {
  const effects: SkillEffect[] = [{ effect: "strike", strength: 30 }];
  const open = (more: Partial<NonNullable<OwnCreature["parts"][number]["skill"]>>, part: Partial<OwnCreature["parts"][number]> = {}) => {
    const one = madeUpPart("arms", { skill: { name: "Pour", target: "oneEnemy", effects, ...more }, ...part });
    return renderToStaticMarkup(<SkillPage cards={[cardOf(madeUpCreature, one)]} open={0} onOpen={vi.fn()} onClose={vi.fn()} />);
  };

  test("says every number, the skill's own words, how far it is to EX and where it comes from", () => {
    const text = read(open({ description: "It pours.", originStory: "It rained once." }, { exPoints: 35 }));
    expect(text).toContain("Pour 30 Hits 1 enemy for 30. It pours. EX 35 / 100 It rained once.");
  });

  test("an EX one says what EX adds", () => {
    const text = read(open({ exDescription: "It floods." }, { ex: true, exPoints: 100 }));
    expect(text).toContain("EX Done It floods.");
  });

  test("never makes up a story the server did not send (D-75)", () => {
    const flameWhip = madeUpPart("arms", { skillId: "flame-whip", skill: { name: "Flame Whip", target: "oneEnemy", effects } });
    expect(cardOf(madeUpCreature, flameWhip).story).toBeUndefined();
  });

  test("uses the look the server sends: class, rarity and painting", () => {
    const part = madeUpPart("crown", {
      skillId: "s1-bough",
      skill: { name: "Bough", target: "oneAlly", effects, classId: "thalune", rare: true, rareArtUrl: "https://cdn.ancestra.test/bough.png" } as never,
    });
    expect(cardOf(madeUpCreature, part)).toMatchObject({ classId: "thalune", rare: true, art: "https://cdn.ancestra.test/bough.png" });
  });
});

describe("what a skill does, in words", () => {
  test("what harms goes to the enemy, what helps on the same skill goes to the creature itself", () => {
    const skill = { target: "oneEnemy", effects: [{ effect: "strike", strength: 15 }, { effect: "shield", strength: 20, turns: 2 }] } as const;
    expect(shortWords(skill)).toBe("Hits 1 enemy. Shields itself.");
    expect(fullWords(skill)).toBe("Hits 1 enemy for 15. Shields itself from 20 for 2 rounds.");
  });

  test("a second effect on the same creature does not name it again", () => {
    expect(fullWords({ target: "oneAlly", effects: [{ effect: "recovery", strength: 35, turns: 2 }, { effect: "empowerExpose", kind: "empower", strength: 40, turns: 1 }] })).toBe(
      "Heals 1 friend for 35 over 2 rounds. Makes it hit 40% harder for 1 round.",
    );
    expect(shortWords({ target: "allEnemies", effects: [{ effect: "sweep", strength: 15 }, { effect: "speed", direction: "down", strength: 20, turns: 2 }] })).toBe(
      "Hits all enemies. Makes them slower.",
    );
    expect(fullWords({ target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }, { effect: "flurry", hits: 2, strength: 5 }] })).toBe(
      "Hits 1 enemy for 20. Hits 2 more times, 5 in all.",
    );
  });

  test("every skill of the six classes has words and its facts", () => {
    for (const id of ["briaroth", "emberoth", "gravorn", "noctharn", "thalune", "zephyrn"]) {
      const file = JSON.parse(readFileSync(new URL(`../../../../content/classes/${id}.json`, import.meta.url), "utf8")) as {
        skills: { name: string; target: "oneEnemy"; effects: SkillEffect[]; exEffects: SkillEffect[] }[];
      };
      for (const skill of file.skills) {
        for (const effects of [skill.effects, skill.exEffects]) {
          const say = { target: skill.target, effects };
          const facts = skillFacts(say);
          expect(facts, skill.name).toHaveLength(Math.min(effects.length, MOST_FACTS));
          // What it does first stands first, and everything with a number shows it.
          facts.forEach(({ number, trend }, place) => {
            const effect = effects[place];
            expect(number, skill.name).toEqual("strength" in effect ? expect.stringContaining(String(effect.strength)) : null);
            expect(trend).toBeNull();
          });
          for (const words of [shortWords(say), fullWords(say)]) {
            expect(words, skill.name).toMatch(/^[A-Z].*\.$/);
            expect(words, skill.name).not.toMatch(/undefined|null|\u2014/);
          }
        }
      }
    }
  });
});

describe("about a creature", () => {
test("one place says why its numbers are not those of the same skill on another creature, and nothing when they are the same", () => {
  const said = (ownNumbers: unknown, attack = 136.5) =>
    read(details({ creature: { ...madeUpCreature, className: "Emberoth", matchingParts: 4, stats: { ...madeUpCreature.stats, attack }, ownNumbers } as never }));
  expect(said({ attackBonus: 30, example: { from: 10, to: 14 } })).toContain("Emberoth parts 4 of 4: +30% attack. With 136.5 attack, 10 on a skill becomes 14.");
  const soft = said({ attackBonus: 0, example: { from: 10, to: 9 } }, 90);
  expect(soft).toContain("With 90 attack, 10 on a skill becomes 9.");
  expect(soft).not.toContain("parts 4 of 4: +");
  expect(said({ attackBonus: 0, example: null }, 100)).not.toContain("on a skill becomes");
});

  test("says its class, where it came from, its class story, and that a healer heals its team", () => {
    const text = read(details({ creature: { ...madeUpCreature, teamHealingShare: 0.12 } }));
    expect(text).toContain("Emberoth");
    expect(text).toContain("Captured");
    expect(text).toContain(CLASS_STORIES.emberoth);
    expect(text).toContain("Heals its team for 12% of the damage it deals.");
    expect(read(details())).not.toContain("Heals its team");
  });

  test("adding is off with a full team, with the reason, and taking out always works", () => {
    expect(button(details(), "Add to team")).not.toMatch(/ disabled/);
    const full = details({ full: true });
    expect(button(full, "Add to team")).toMatch(/ disabled/);
    expect(full).toContain(TEAM_FULL);
    const inTeam = details({ full: true, creature: { ...madeUpCreature, teamPosition: 2 } });
    expect(button(inTeam, "Take out of team")).not.toMatch(/ disabled/);
    expect(inTeam).not.toContain(TEAM_FULL);
  });

  test("a locked creature says the level it needs and cannot be added", () => {
    const locked = "This creature is locked. You can use it again at total level 10.";
    const html = details({ creature: { ...madeUpCreature, locked } });
    expect(html).toContain(locked);
    expect(button(html, "Add to team")).toMatch(/ disabled/);
  });

  test("it can be named, and a name can be cleared", () => {
    const html = details({ creature: { ...madeUpCreature, name: "Mossy" } });
    expect(html).toMatch(/<input[^>]*maxLength="24"[^>]*value="Mossy"/i);
    expect(html).toContain('aria-label="Save name of Mossy (Emberoth)"');
    // Nothing to save until something else is typed. An empty name takes it away.
    expect(html).toMatch(/disabled=""[^>]*aria-label="Save name of Mossy \(Emberoth\)"|aria-label="Save name of Mossy \(Emberoth\)"[^>]*disabled=""/);
  });

  test("shows what the server says when it refuses", () => {
    expect(details({ message: "You can only name your own creatures." })).toContain('<p role="status">You can only name your own creatures.</p>');
  });

  test("a press asks for the team without that creature if it was in, and with it at the end if it was not", () => {
    const [a, b, c] = ["a", "b", "c"] as OwnCreature["id"][] as [OwnCreature["id"], OwnCreature["id"], OwnCreature["id"]];
    expect(teamAfterPress([a, b], c)).toEqual([a, b, c]);
    expect(teamAfterPress([a, b, c], b)).toEqual([a, c]);
    // Taking out the last one asks for an empty team, which the server refuses with its own message.
    expect(teamAfterPress([a], a)).toEqual([]);
  });

  test("the class stories are the ones in the class files and in creatures.md 1.6", () => {
    for (const id of ["briaroth", "emberoth", "gravorn", "noctharn", "thalune", "zephyrn"] as const) {
      const { theme } = JSON.parse(readFileSync(new URL(`../../../../content/classes/${id}.json`, import.meta.url), "utf8")) as { theme: string };
      expect(lookupClassStory(id)).toBe(theme);
      expect(theme).not.toContain("\u2014");
    }
    expect(readFileSync(new URL("../../../../docs/design/creatures.md", import.meta.url), "utf8")).toContain(`"${WANDERYN_CLASS_STORY}"`);
    expect(lookupClassStory("made-up-class")).toBeNull();
  });
});

test("a skill that is EX on a creature looks it on every small card of that creature, and only that one", () => {
  const made = called("Alder", 1, { parts: madeUpParts({ crown: { ex: true } }) });
  serverSays([made]);
  expect(page().match(/anc-mini--ex/g)).toHaveLength(1);
  expect(details({ creature: made, onCard: vi.fn() }).match(/data-ex="true"/g)).toHaveLength(1);
  const cards = made.parts.map((part) => cardOf(made, part));
  expect(renderToStaticMarkup(<SkillPage cards={cards} open={1} onOpen={vi.fn()} onClose={vi.fn()} />).match(/anc-mini--ex/g)).toHaveLength(1);
});
