import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import { awardExForWin, STARTING_EX_SETTINGS as settings, type GeneProgress, type TeamMember } from "./ex-progress";

const PARTS = ["crown", "eyes", "arms", "mantle", "tail"];
const fresh = (): GeneProgress => ({ exPoints: 0, ex: false });
const done = (): GeneProgress => ({ exPoints: settings.pointsNeeded, ex: true });

/** A made-up creature. `exParts` lists the parts that are already EX. */
function creature(id: string, exParts: string[] = []): TeamMember {
  return { id, genes: Object.fromEntries(PARTS.map((part) => [part, exParts.includes(part) ? done() : fresh()])) };
}
const totalPoints = (member: TeamMember) => Object.values(member.genes).reduce((sum, gene) => sum + gene.exPoints, 0);

describe("a win against wild creatures (breeding-ex.md 2.1)", () => {
  test("adds the encounter's EX value to exactly one gene on every creature in the team", () => {
    const { team, awards } = awardExForWin([creature("a"), creature("b"), creature("c")], 5, settings, seededRandom(1));
    expect(awards.map((award) => award.creatureId)).toEqual(["a", "b", "c"]);
    for (const member of team) {
      expect(totalPoints(member)).toBe(5);
      expect(Object.values(member.genes).filter((gene) => gene.exPoints > 0)).toHaveLength(1);
    }
  });

  test("the gene is picked at random: over many wins every part is picked about equally", () => {
    const picks: Record<string, number> = {};
    for (let seed = 0; seed < 5000; seed += 1) {
      const { awards } = awardExForWin([creature("a")], 1, settings, seededRandom(seed));
      picks[awards[0].part] = (picks[awards[0].part] ?? 0) + 1;
    }
    expect(Object.keys(picks).sort()).toEqual([...PARTS].sort());
    for (const part of PARTS) {
      expect(picks[part]).toBeGreaterThan(850);
      expect(picks[part]).toBeLessThan(1150);
    }
  });

  test("only a gene that is not yet EX is picked", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const almost = creature("a", ["crown", "eyes", "arms", "mantle"]);
      const { awards } = awardExForWin([almost], 5, settings, seededRandom(seed));
      expect(awards).toEqual([{ creatureId: "a", part: "tail", becameEx: false }]);
    }
  });

  test("a gene becomes EX when its points reach the amount needed", () => {
    let team = [creature("a", ["crown", "eyes", "arms", "mantle"])];
    for (let win = 1; win <= 19; win += 1) {
      const result = awardExForWin(team, 5, settings, seededRandom(win));
      expect(result.awards[0].becameEx).toBe(false);
      team = result.team;
    }
    expect(team[0].genes.tail).toEqual({ exPoints: 95, ex: false });
    const last = awardExForWin(team, 5, settings, seededRandom(20));
    expect(last.awards[0].becameEx).toBe(true);
    expect(last.team[0].genes.tail).toEqual({ exPoints: 100, ex: true });
  });

  test("points beyond what the gene needs are not carried over to it or to another gene", () => {
    const start = [creature("a", ["crown", "eyes", "arms"])];
    const { team } = awardExForWin(start, 250, settings, seededRandom(3));
    expect(totalPoints(team[0])).toBe(totalPoints(start[0]) + settings.pointsNeeded);
    expect(Object.values(team[0].genes).filter((gene) => gene.ex)).toHaveLength(4);
  });

  test("a creature whose genes are all EX earns nothing more", () => {
    const full = creature("full", PARTS);
    const { team, awards } = awardExForWin([full, creature("b")], 5, settings, seededRandom(4));
    expect(team[0]).toEqual(full);
    expect(awards.map((award) => award.creatureId)).toEqual(["b"]);
  });

  test("about 20 wins per gene at the starting value: one creature is fully EX after 100 wins, not 99", () => {
    let team = [creature("a")];
    for (let win = 1; win <= 99; win += 1) team = awardExForWin(team, 5, settings, seededRandom(win)).team;
    expect(Object.values(team[0].genes).every((gene) => gene.ex)).toBe(false);
    team = awardExForWin(team, 5, settings, seededRandom(100)).team;
    expect(Object.values(team[0].genes).every((gene) => gene.ex)).toBe(true);
  });

  test("a harder encounter with a higher EX value gets there in fewer wins", () => {
    let team = [creature("a", ["crown", "eyes", "arms", "mantle"])];
    let wins = 0;
    while (!team[0].genes.tail.ex) {
      team = awardExForWin(team, 20, settings, seededRandom(wins)).team;
      wins += 1;
    }
    expect(wins).toBe(5);
  });
});

describe("the amount a gene needs is one setting (breeding-ex.md 2.3)", () => {
  test("a different setting changes when a gene becomes EX", () => {
    const start = [creature("a", ["crown", "eyes", "arms", "mantle"])];
    expect(awardExForWin(start, 5, { pointsNeeded: 5 }, seededRandom(1)).team[0].genes.tail.ex).toBe(true);
    expect(awardExForWin(start, 5, { pointsNeeded: 6 }, seededRandom(1)).team[0].genes.tail.ex).toBe(false);
  });
});

describe("it is repeatable and safe", () => {
  test("the same seed gives the same result", () => {
    const team = [creature("a"), creature("b"), creature("c")];
    expect(awardExForWin(team, 5, settings, seededRandom(42))).toEqual(awardExForWin(team, 5, settings, seededRandom(42)));
  });

  test("the result does not depend on the order the parts are stored in", () => {
    const forwards = creature("a");
    const backwards: TeamMember = { id: "a", genes: Object.fromEntries([...PARTS].reverse().map((part) => [part, fresh()])) };
    expect(awardExForWin([forwards], 5, settings, seededRandom(9)).awards).toEqual(
      awardExForWin([backwards], 5, settings, seededRandom(9)).awards,
    );
  });

  test("the team passed in is not changed", () => {
    const team = [creature("a")];
    const before = JSON.stringify(team);
    awardExForWin(team, 5, settings, seededRandom(1));
    expect(JSON.stringify(team)).toBe(before);
  });

  test("an EX value of zero gives nothing", () => {
    const team = [creature("a")];
    expect(awardExForWin(team, 0, settings, seededRandom(1))).toEqual({ team, awards: [] });
  });

  test("an EX value below zero, or a setting of zero, is refused", () => {
    expect(() => awardExForWin([creature("a")], -1, settings, seededRandom(1))).toThrow("below zero");
    expect(() => awardExForWin([creature("a")], Number.NaN, settings, seededRandom(1))).toThrow("below zero");
    expect(() => awardExForWin([creature("a")], 5, { pointsNeeded: 0 }, seededRandom(1))).toThrow("above zero");
  });
});
