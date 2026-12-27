import { describe, expect, test } from "vitest";
import { BODY_PARTS, type Creature } from "../../../contracts/src/index.ts";
import { legalMoves, PLAIN_ATTACK_ID, playMove, startBattleWithEvents, type Battle, type BattleEvent } from "../battle/battle";
import { creature, frozen, play, rules, start } from "../battle/test-kit";
import { PLACEHOLDER_CLASSES } from "../placeholders/placeholder-classes";
import { randomIndex, seededRandom } from "../random";
import {
  isHidden,
  revealedByEvents,
  revealedByOwning,
  STARTING_DISCOVERY_SETTINGS as settings,
  whatIsKnown,
  withDiscovered,
  type Discovered,
  type OwnedGenes,
} from "./discovery";

// Every skill and creature here is a placeholder. Nothing here is real game content.
const plain = (skillId: string): Discovered => ({ skillId, ex: false });
const exOf = (skillId: string): Discovered => ({ skillId, ex: true });

/** Five genes: skill number 1 of one placeholder class on every part, EX on the parts named. */
function genes(colour: "red" | "blue" | "green", exParts: string[] = []): OwnedGenes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: exParts.includes(part) }]);
  return Object.fromEntries(entries) as OwnedGenes;
}

describe("a player's list of discovered skills (battle.md 5.1)", () => {
  test("a newly discovered skill is added to the end, and everything already there stays, in order", () => {
    const list = [plain("a"), plain("b")];
    expect(withDiscovered(list, [plain("c")])).toEqual([plain("a"), plain("b"), plain("c")]);
    expect(withDiscovered(list, [plain("d"), plain("c")])).toEqual([plain("a"), plain("b"), plain("d"), plain("c")]);
  });

  test("nothing is listed twice: not a skill already there, and not one found twice at once", () => {
    const list = [plain("a"), exOf("b")];
    expect(withDiscovered(list, [plain("a"), exOf("b"), plain("c"), plain("c")])).toEqual([plain("a"), exOf("b"), plain("c")]);
  });

  test("nothing is ever taken out, whatever is found", () => {
    const list = [plain("a"), exOf("a"), plain("b")];
    for (const found of [[], [plain("a")], [plain("z")], [exOf("b"), plain("b")]]) {
      expect(withDiscovered(list, found).slice(0, list.length)).toEqual(list);
    }
  });

  test("with nothing new, the very same list comes back, so the caller knows there is nothing to save", () => {
    const list = [plain("a"), exOf("b")];
    expect(withDiscovered(list, [])).toBe(list);
    expect(withDiscovered(list, [exOf("b"), plain("a")])).toBe(list);
    expect(withDiscovered(list, [plain("b")])).not.toBe(list);
  });

  test("the EX version and the plain version of one skill are two different discoveries", () => {
    expect(withDiscovered([plain("a")], [exOf("a")])).toEqual([plain("a"), exOf("a")]);
    expect(withDiscovered([exOf("a")], [plain("a")])).toEqual([exOf("a"), plain("a")]);
  });

  test("the lists handed in are never changed, and only the skill and its version are kept", () => {
    const list = frozen([plain("a")]);
    const found = frozen([{ skillId: "b", ex: true, byId: "wild-1", name: "must not be kept" }]);
    expect(withDiscovered(list, found)).toEqual([plain("a"), exOf("b")]);
    expect(list).toEqual([plain("a")]);
  });
});

describe("what a fight's events reveal (battle.md 5.1: they see its move used)", () => {
  const used = (byId: string, skillId: string, ex = false): BattleEvent => ({ type: "skillUsed", byId, skillId, ex, targetId: null });

  test("a move used by any creature in the fight is revealed: a wild creature's, an opponent's or the player's own", () => {
    const events = [used("wild-1", "bite"), used("mine-a", "lash"), used("their-b", "gust")];
    expect(revealedByEvents(events)).toEqual([plain("bite"), plain("lash"), plain("gust")]);
  });

  test("the version that was used is the one revealed: EX when the EX version was used, and not the other one", () => {
    expect(revealedByEvents([used("wild-1", "bite", true)])).toEqual([exOf("bite")]);
    expect(revealedByEvents([used("wild-1", "bite", false)])).toEqual([plain("bite")]);
    // One creature has the plain version and another the EX version: both are used, so both are revealed.
    expect(revealedByEvents([used("wild-1", "bite"), used("wild-2", "bite", true)])).toEqual([plain("bite"), exOf("bite")]);
  });

  test("a move used many times is revealed once", () => {
    expect(revealedByEvents([used("wild-1", "bite"), used("wild-2", "bite"), used("wild-1", "bite")])).toEqual([plain("bite")]);
  });

  test("the plain attack is not a part, so it is never revealed", () => {
    expect(revealedByEvents([used("wild-1", PLAIN_ATTACK_ID), used("mine-a", PLAIN_ATTACK_ID)])).toEqual([]);
  });

  test("a class's own built-in effect is not a part, so it reveals nothing", () => {
    const events: BattleEvent[] = [
      { type: "builtInEffect", byId: "wild-1", effectId: "standing-stones" },
      { type: "effectApplied", byId: "wild-1", skillId: null, targetId: "wild-1", effect: "shield", size: 12, turns: 3 },
      { type: "heal", byId: "wild-1", skillId: null, targetId: "wild-2", amount: 4, healthLeft: 90 },
    ];
    expect(revealedByEvents(events)).toEqual([]);
  });

  test("a turn lost to Stun, sudden death and the end of the fight reveal nothing", () => {
    const events: BattleEvent[] = [
      { type: "turnLost", creatureId: "wild-1", reason: "stun" },
      { type: "suddenDeathDamage", targetId: "wild-1", amount: 5, healthLeft: 10, defeated: false },
      { type: "effectExpired", targetId: "wild-1", effect: "shield" },
      { type: "ended", winner: "player" },
    ];
    expect(revealedByEvents(events)).toEqual([]);
  });

  test("only the use itself counts: an event that names a skill without it having been used reveals nothing", () => {
    // The battle rules never send these without the move's own `skillUsed` first (see the next tests). If one
    // ever arrived alone, it would not say which version was used, so it must not discover anything.
    const events: BattleEvent[] = [
      { type: "damage", byId: "wild-1", skillId: "bite", targetId: "mine-a", amount: 9, lucky: false, absorbed: 0, healthLost: 9, healthLeft: 91, defeated: false },
      { type: "heal", byId: "wild-1", skillId: "mend", targetId: "wild-1", amount: 4, healthLeft: 90 },
      { type: "effectApplied", byId: "wild-1", skillId: "shell", targetId: "wild-1", effect: "shield", size: 12, turns: 3 },
      { type: "effectRefreshed", byId: "wild-1", skillId: "shell", targetId: "wild-1", effect: "shield", size: 12, turns: 3 },
      { type: "effectRemoved", targetId: "wild-1", effect: "stun", reason: "cleansed", byId: "wild-2", skillId: "rinse" },
      { type: "effectDidNothing", byId: "wild-1", skillId: "hush", targetId: "mine-a", effect: "stun", reason: "cannotBeStunnedYet" },
      { type: "damageOverTime", byId: "wild-1", skillId: "sting", targetId: "mine-a", amount: 3, absorbed: 0, healthLost: 3, healthLeft: 88, defeated: false },
      { type: "recovery", byId: "wild-1", skillId: "mend", targetId: "wild-1", amount: 4, healthLeft: 94 },
    ];
    expect(revealedByEvents(events)).toEqual([]);
  });

  test("a move that did nothing is still a move used", () => {
    // A heal on a creature at full Health does nothing. The battle rules still say the skill was used.
    const battle = start(creature("a", "left", ["placeholder-red-eyes-1"], { speed: 30 }), creature("b", "right", ["placeholder-blue-arms-1"]));
    const { events } = play(battle, "placeholder-red-eyes-1", "a");
    expect(events.some((event) => event.type === "effectDidNothing" && event.reason === "fullHealth")).toBe(true);
    expect(revealedByEvents(events)).toEqual([plain("placeholder-red-eyes-1")]);
  });

  test("in real fights, every skill any event names has been revealed by the time the event happens", () => {
    // Whole fights with the real battle rules and random moves. Every event that names a skill must come after
    // the use of that skill, so nothing an event names is ever still hidden from a player who was in the fight.
    const classes = PLACEHOLDER_CLASSES;
    for (let seed = 1; seed <= 25; seed += 1) {
      const random = seededRandom(seed);
      const team = (side: string) =>
        [0, 1, 2].map((place) => {
          const { skills } = classes[randomIndex(random, classes.length)];
          const own = BODY_PARTS.map((part) => {
            const onPart = skills.filter((skill) => skill.part === part);
            return onPart[randomIndex(random, onPart.length)];
          });
          const exSkillIds = own.filter(() => random() < 0.5).map((skill) => skill.id);
          return creature(`${side}-${place}`, side, own, { speed: 15 + randomIndex(random, 10) }, { exSkillIds });
        });
      let battle: Battle;
      let events: BattleEvent[];
      ({ battle, events } = startBattleWithEvents([...team("left"), ...team("right")], rules, random));
      const seen: BattleEvent[] = [];
      const check = (newEvents: BattleEvent[]) => {
        for (const event of newEvents) {
          seen.push(event);
          if (!("skillId" in event) || event.skillId === null || event.skillId === PLAIN_ATTACK_ID) continue;
          const user = battle.fighters.find((fighter) => fighter.id === event.byId)!;
          const version = { skillId: event.skillId, ex: user.exSkillIds?.includes(event.skillId) ?? false };
          expect(revealedByEvents(seen)).toContainEqual(version);
        }
      };
      check(events);
      for (let moves = 0; moves < 400 && battle.winner === null; moves += 1) {
        const legal = legalMoves(battle, rules);
        const { skillId, targets } = legal[randomIndex(random, legal.length)];
        const move = targets === null ? { skillId } : { skillId, targetId: targets[randomIndex(random, targets.length)] };
        ({ battle, events } = playMove(battle, move, rules, random));
        check(events);
      }
      expect(battle.winner).not.toBeNull();
      // And nothing is revealed that was not used: every revealed skill belongs to a creature in the fight.
      const inTheFight = battle.fighters.flatMap((fighter) =>
        fighter.skills.map((skill) => ({ skillId: skill.id, ex: fighter.exSkillIds?.includes(skill.id) ?? false })),
      );
      for (const revealed of revealedByEvents(seen)) expect(inTheFight).toContainEqual(revealed);
    }
  });
});

describe("what owning a creature reveals (battle.md 5.1: they own a creature that has it)", () => {
  test("the skill on each of its five parts", () => {
    expect(revealedByOwning(genes("red"))).toEqual(BODY_PARTS.map((part) => plain(`placeholder-red-${part}-1`)));
  });

  test("a gene that is EX reveals the EX version, and the plain version the player owned before it became EX", () => {
    const revealed = revealedByOwning(genes("blue", ["arms"]));
    expect(revealed).toContainEqual(exOf("placeholder-blue-arms-1"));
    expect(revealed).toContainEqual(plain("placeholder-blue-arms-1"));
    expect(revealed.filter((one) => one.ex)).toEqual([exOf("placeholder-blue-arms-1")]);
    expect(revealed).toHaveLength(6);
  });

  test("a gene that is not EX reveals no EX version", () => {
    expect(revealedByOwning(genes("green")).some((one) => one.ex)).toBe(false);
  });

  test("it reads only the skill and whether it is EX, whatever else a gene carries", () => {
    const saved: Creature["genes"] = {
      crown: { skillId: "s-crown", ex: false, exPoints: 70 },
      eyes: { skillId: "s-eyes", ex: false, exPoints: 0 },
      arms: { skillId: "s-arms", ex: false, exPoints: 99 },
      mantle: { skillId: "s-mantle", ex: false, exPoints: 0 },
      tail: { skillId: "s-tail", ex: false, exPoints: 0 },
    };
    expect(revealedByOwning(saved)).toEqual(BODY_PARTS.map((part) => plain(`s-${part}`)));
  });
});

describe("whether a skill is still a ? for a player (battle.md 5.2)", () => {
  test("a skill in the player's saved list is not hidden, and any other is", () => {
    const known = whatIsKnown([plain("bite")], [], settings);
    expect(isHidden(plain("bite"), known)).toBe(false);
    expect(isHidden(plain("gust"), known)).toBe(true);
  });

  test("the EX version is hidden until it is discovered itself, and so is the plain version", () => {
    const knowsPlain = whatIsKnown([plain("bite")], [], settings);
    expect(isHidden(exOf("bite"), knowsPlain)).toBe(true);
    const knowsEx = whatIsKnown([exOf("bite")], [], settings);
    expect(isHidden(plain("bite"), knowsEx)).toBe(true);
    expect(isHidden(exOf("bite"), knowsEx)).toBe(false);
    const knowsBoth = whatIsKnown([plain("bite"), exOf("bite")], [], settings);
    expect(isHidden(plain("bite"), knowsBoth) || isHidden(exOf("bite"), knowsBoth)).toBe(false);
  });

  test("every skill on a creature of the player's is known, even when it is not in the saved list yet", () => {
    const known = whatIsKnown([], [genes("red"), genes("blue", ["tail"])], settings);
    for (const part of BODY_PARTS) expect(isHidden(plain(`placeholder-red-${part}-1`), known)).toBe(false);
    expect(isHidden(exOf("placeholder-blue-tail-1"), known)).toBe(false);
    expect(isHidden(exOf("placeholder-red-tail-1"), known)).toBe(true);
    expect(isHidden(plain("placeholder-green-tail-1"), known)).toBe(true);
  });

  test("with nothing saved and no creature, everything is hidden", () => {
    const known = whatIsKnown([], [], settings);
    for (const skill of PLACEHOLDER_CLASSES.flatMap((one) => one.skills)) {
      expect(isHidden(plain(skill.id), known)).toBe(true);
      expect(isHidden(exOf(skill.id), known)).toBe(true);
    }
  });

  test("the plain attack is never hidden: it is not a part", () => {
    expect(isHidden(plain(PLAIN_ATTACK_ID), whatIsKnown([], [], settings))).toBe(false);
  });

  test("nothing is known to everyone until Jason says so, and his answer is one setting", () => {
    expect(settings.knownToEveryone).toEqual([]);
    // What his answer will look like: one entry for each skill and version that every player starts with.
    const answered = { knownToEveryone: [plain("bite")] };
    const known = whatIsKnown([], [], answered);
    expect(isHidden(plain("bite"), known)).toBe(false);
    expect(isHidden(exOf("bite"), known)).toBe(true);
    expect(isHidden(plain("gust"), known)).toBe(true);
  });
});
