import { useQuery } from "convex/react";
import { getFunctionName } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CollectionScreen, CollectionView } from "./CollectionScreen";
import { cardOf } from "./skillCardOf";
import { classCounts, fill, firstShown, ownSkills, pressCreature, pressSkill, skillRows, teamFirst, type Shown } from "./collectionView";
import { called, madeUpCreature, madeUpPart, madeUpParts } from "./creature.testkit";
import type { OwnCreature, OwnPart } from "./CreatureLook";
import { seenCard, type SkillBook } from "./skillCardOf";
import { SkillPage } from "./SkillPage";
import { teamScreenCss } from "./teamScreenStyles";

// The screen only shows what the server sends, so the server's answer is stubbed here.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));
const serverSays = (answer: OwnCreature[] | undefined, book?: SkillBook) =>
  vi.mocked(useQuery).mockImplementation(((query: never) => (getFunctionName(query) === "creatures:skillBook" ? book : answer)) as never);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const page = () => renderToStaticMarkup(<CollectionScreen onFamily={vi.fn()} />);

/** A part whose skill belongs to a class, the way the server says it. */
const of = (part: OwnPart["part"], classId: string, more: Partial<OwnPart> = {}): Partial<OwnPart> => ({
  skillId: `${classId}-${part}`,
  skill: { ...madeUpPart(part).skill!, name: `${classId} ${part}`, classId } as never,
  ...more,
});
const fire = called("Alder", 2, { parts: madeUpParts({ crown: of("crown", "emberoth"), arms: of("arms", "emberoth", { ex: true }), mantle: of("mantle", "thalune"), tail: of("tail", "thalune") }) });
const water = called("Birch", null, { classId: "thalune", className: "Thalune", parts: madeUpParts({ crown: of("crown", "thalune"), arms: of("arms", "emberoth"), mantle: of("mantle", "thalune"), tail: { skill: null } }) } as never);
const both = [water, fire];
const skills = ownSkills(both);
const none: Shown = { classId: "emberoth", creature: null, skill: null, grid: "creatures" };
const view = (shown: Partial<Shown> = {}, creatures: OwnCreature[] = both, book?: SkillBook) =>
  renderToStaticMarkup(<CollectionView creatures={creatures} book={book} shown={{ ...none, ...shown }} onShown={vi.fn()} onDetails={vi.fn()} onFamily={vi.fn()} onCard={vi.fn()} />);

/** Four skills for each part of an Emberoth. The player has two and has seen one more, a crown. */
const four = { crown: 4, arms: 4, mantle: 4, tail: 4 };
const crown = (skillId: string, name: string): SkillBook["discovered"][number] => ({ skillId, part: "crown", ex: false, skill: { ...madeUpPart("crown").skill!, name, classId: "emberoth" } });
const BOOK: SkillBook = { discovered: [crown("emberoth-crown", "emberoth crown"), crown("emberoth-seen", "Seen Halo")], count: { emberoth: four, thalune: four } };

describe("the Collection page", () => {
  test("a skill is owned, only seen, or a \"?\" that comes last and says nothing but its part", () => {
    const row = skillRows(skills, "emberoth", BOOK).slice(0, 4);
    expect(row.map((place) => place?.kind)).toEqual(["own", "seen", "hidden", "hidden"]);
    expect(Object.keys(row[2]!).sort()).toEqual(["id", "kind", "part"]);

    const html = view({}, both, BOOK);
    expect(html.match(/anc-square--hidden/g)).toHaveLength(13);
    expect(html.match(/anc-square--seen/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Seen Halo, seen but not yours"');
    expect(read(html)).toContain("Emberoth Normal EX 3 of 16");
    // Every "?" of one part is the same, letter for letter, so nothing tells one from another.
    const crowns = html.match(/<button[^>]*aria-label="Crown: Not discovered yet".*?<\/button>/g)!;
    expect(crowns).toHaveLength(2);
    expect(new Set(crowns).size).toBe(1);
    // The empty places among the creatures are free places and stay empty.
    expect(html.match(/anc-face--none/g)).toHaveLength(23);
  });

  test("the card of a skill that was only seen says so, and has no way to EX", () => {
    const html = renderToStaticMarkup(<SkillPage cards={[seenCard(BOOK.discovered[1]!)]} open={0} onOpen={vi.fn()} onClose={vi.fn()} />);
    expect(read(html)).toContain("Seen Halo");
    expect(read(html)).toContain("You have seen this. No creature of yours has it.");
    expect(html).not.toContain("anc-ex");
  });

  test("says that it is loading, or that there is nothing yet", () => {
    serverSays(undefined);
    expect(read(page())).toBe("Loading…");
    serverSays([]);
    expect(read(page())).toBe("You do not own any creatures yet.");
  });

  test("shows every creature the server sent, the team first with its places, then empty places up to 25", () => {
    const html = view();
    expect(teamFirst([water, called("Cedar", 1), fire]).map(({ name }) => name)).toEqual(["Cedar", "Alder", "Birch"]);
    expect([...html.matchAll(/class="anc-facebtn[^"]*" aria-label="([^"]+)"/g)].map(([, label]) => label)).toEqual(["Alder (Emberoth), place 2 in your team", "Birch (Thalune)"]);
    expect(html.match(/anc-face--none/g)).toHaveLength(23);
    expect(read(html)).toContain("Creatures 2");
  });

  test("both grids are the same size and grow in full rows", () => {
    expect(fill([1, 2], 25)).toHaveLength(25);
    expect(fill(Array.from({ length: 26 }, (_, n) => n), 25)).toHaveLength(30);
    expect(skillRows(skills, "emberoth")).toHaveLength(16);
    const css = teamScreenCss.match(/\.anc-five \{[^}]+\}/)![0];
    expect(css).toContain("grid-template-columns: repeat(5, calc(var(--anc-face) * 1px)); grid-auto-rows: calc(var(--anc-face) * 1px)");
    // Four skills and the three gaps between them are as wide as five creatures and their four gaps.
    const wide = teamScreenCss.match(/\.anc-five\.anc-five--skills \{[^}]+\}/)![0];
    expect(wide).toContain("grid-template-columns: repeat(4, var(--anc-side)); grid-auto-rows: var(--anc-side)");
    const [, share, extra] = /--anc-side: calc\(var\(--anc-face\) \* ([\d.]+)px \+ ([\d.]+)px\)/.exec(wide)!;
    const gap = Number(/gap: (\d+)px/.exec(css)![1]);
    for (const face of [50, 76, 100]) expect(4 * (face * Number(share) + Number(extra)) + 3 * gap).toBeCloseTo(5 * face + 4 * gap);
    expect(view().match(/<div class="anc-five anc-five--skills">/g)).toHaveLength(1);
  });

  test("a skill is there once, however many creatures have it, and its normal and its EX version are both to be seen", () => {
    const arms = skills.filter(({ id }) => id === "emberoth-arms");
    expect(arms).toHaveLength(1);
    expect(arms[0]).toMatchObject({ ex: true, on: [water.id, fire.id], exOn: [fire.id] });
    // EX belongs to one creature. The normal side says nothing of it, and says how many have the skill.
    expect(view()).not.toContain("anc-square--ex");
    expect(view()).toContain('aria-label="emberoth arms"');
    expect(view()).toContain('<b class="anc-square__many">×2</b>');
    const ex = view({ ex: true });
    expect(ex.match(/anc-square--ex/g)).toHaveLength(1);
    expect(ex).toContain('aria-label="emberoth arms, EX"');
    expect(ex).toContain('aria-label="emberoth crown, not EX yet"');
    expect(read(view({ ex: true, skill: "emberoth-arms" }))).toContain("1 of 2 have it as EX");
    // A creature that is pressed shows its own versions, whichever side was open.
    expect(view(pressCreature(none, fire, skills)).match(/anc-square--ex/g)).toHaveLength(1);
    expect(view({ creature: water.id, ex: true })).not.toContain('aria-label="emberoth arms, EX"');
  });

  test("a skill that is missing from the game, and a skill the player does not have, are not named or guessed", () => {
    expect(skills.some(({ card }) => card.name === "Unknown skill")).toBe(false);
    const html = view();
    expect(html.match(/anc-square--none" aria-hidden="true"/g)).toHaveLength(14);
    expect(read(html)).toContain("Emberoth Normal EX 2");
  });

  test("each row is one part of the body", () => {
    expect(skillRows(skills, "thalune").map((skill) => skill?.part ?? null).filter((_, place) => place % 4 === 0)).toEqual(["crown", null, "mantle", "tail"]);
  });

  test("a press on a creature lights its skills in the class it has most of, and the same press puts it back", () => {
    const shown = pressCreature(none, water, skills);
    expect(shown).toEqual({ classId: "thalune", creature: water.id, skill: null, grid: "skills" });
    expect(classCounts(fire, skills)).toMatchObject({ emberoth: 2, thalune: 2, gravorn: 0 });
    const html = view(pressCreature(none, fire, skills));
    expect(html.match(/class="anc-square[^"]*"[^>]*aria-pressed="true"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Emberoth, 2 of its skills" aria-pressed="true"');
    expect(html).toContain('aria-label="About Alder (Emberoth)"');
    expect(html.match(/aria-label="Open (emberoth|thalune) \w+(, EX)?"/g)).toHaveLength(4);
    expect(html.match(/aria-label="Open [^"]*, EX"/g)).toHaveLength(1);
    expect(pressCreature(shown, water, skills).creature).toBeNull();
  });

  test("a press on a skill leaves only the creatures that have it, and the same press puts them all back", () => {
    const shown = pressSkill({ ...none, creature: fire.id }, "thalune-crown");
    expect(shown).toEqual({ classId: "emberoth", creature: null, skill: "thalune-crown", grid: "creatures" });
    const html = view(shown);
    expect(read(html)).toContain("thalune crown i 1 of 2 have it");
    expect(html).toContain('aria-label="Open thalune crown"');
    expect(html.match(/class="anc-facebtn/g)).toHaveLength(1);
    expect(html.match(/anc-face--none/g)).toHaveLength(24);
    expect(pressSkill(shown, "thalune-crown").skill).toBeNull();
  });

  test("it opens on the class of the first creature, so a new player does not start on an empty grid", () => {
    expect(firstShown([water]).classId).toBe("thalune");
    expect(firstShown([called("Elm", 1, { classId: "wanderyn" } as never)]).classId).toBe("emberoth");
  });

  test("a locked creature is said to be locked and looks it", () => {
    const html = view({}, [called("Alder", null, { locked: "This creature is locked." })]);
    expect(html).toContain('anc-facebtn--locked" aria-label="Alder (Emberoth), locked"');
  });

  test("a creature the server cannot read is still there", () => {
    const { classId: _, className: __, stats: ___, ...rest } = madeUpCreature;
    expect(view({}, [{ ...rest, readable: false, parts: madeUpParts({ tail: { skill: null } }) } as OwnCreature])).toContain('aria-label="Creature"');
  });

  test("uses the painting the server sends for a rare skill", () => {
    const rare = called("Nova", 1, { parts: madeUpParts({ crown: of("crown", "emberoth", { skill: { name: "Bough", target: "oneAlly", effects: [{ effect: "heal", strength: 20 }], classId: "emberoth", rarity: "rare", rareArtUrl: "https://cdn.ancestra.test/bough.png" } as never }) }) });
    expect(view({}, [rare])).toContain('src="https://cdn.ancestra.test/bough.png"');
  });

  test("a screen too narrow for two grids shows one at a time, with tabs", () => {
    const narrow = teamScreenCss.split("@container anc-team (max-width: 1091px)")[1]!;
    expect(narrow).toContain('.anc-coll[data-grid="skills"] > .anc-coll__creatures { display: none; }');
    expect(view({ grid: "skills" })).toMatch(/aria-pressed="false">Creatures<\/button><button type="button" aria-pressed="true">Skills</);
    expect(read(view())).not.toContain("\u2014");
  });
});

test("a skill on its own has its own number, and the same skill among a creature's cards has the creature's", () => {
  const [first] = both;
  const strike = (strength: number) => [{ effect: "strike" as const, strength }];
  const strong = { ...first, parts: first.parts.map((part) => ({ ...part, skill: part.skill && { ...part.skill, effects: strike(14), basicEffects: strike(10) } })) } as typeof first;
  expect(ownSkills([strong]).every(({ card }) => card.facts[0].number === "10")).toBe(true);
  expect(cardOf(strong, strong.parts[0]).facts[0].number).toBe("14");
});
