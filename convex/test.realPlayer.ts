import type { FunctionReturnType } from "convex/server";
import { LIFE_SKILL_IDS, tileAt, WORLD_SIZE, type Cell, type LifeSkillId, type Position } from "../packages/contracts/src/index.ts";
import { REST_ID, type Battle, type BattleRules, type Move } from "../packages/game-rules/src/battle/battle.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { DIRECTIONS, neighbour, tilesBeside, type Direction } from "../packages/game-rules/src/walking.ts";
import { isCrossing, mapKey, sameCell, type MapPlace } from "../packages/game-rules/src/worldMap.ts";
import { thoughtfulMove } from "../scripts/enemyFights";
import { carefulMove } from "../scripts/season/fights";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { battleIn, battleOf, rulesForFight } from "./battles";
import { signUp, type emptyGame } from "./test.setup";

// FOR TESTS ONLY. Somebody who plays the game (#518): they walk, fight, catch and choose a team.
//
// They do only what a player can do. Everything they know comes from the questions the screens ask, and everything
// they do goes through what the browser may call. They never look inside a world's files, and only once inside the
// database: to weigh a move, they think with the same functions that measure a world (scripts/season/fights.ts), and
// those read the fight itself. The move they choose is then sent like anybody's.

type Game = ReturnType<typeof emptyGame>;
type Here = NonNullable<FunctionReturnType<typeof api.walk.here>>;
type Listed = NonNullable<FunctionReturnType<typeof api.creatures.list>>[number];
type Mine = Extract<Listed, { readable: true }>;

/** Sudden death ends every fight long before this many turns of one player. */
export const MOST_TURNS = 400;

/** What this creature is thought to do next. Before a boss they think ahead (docs/design/battle.md 3.5), which takes longer. */
export function chosenMove(battle: Battle, rules: BattleRules, thinkingAhead = false): Move {
  return (thinkingAhead ? thoughtfulMove : carefulMove)(battle, rules, mind);
}
const mind = seededRandom(1);

/** How good a creature looks in the collection: its stats, and what its four skills say they do. */
export function strengthOf({ stats, parts }: Mine): number {
  const skills = parts.reduce(
    (sum, { skill }) =>
      sum +
      // A skill that costs a lot is used less often.
      (12 / (8 + (skill?.cost ?? 0))) *
      (skill?.effects ?? []).reduce((all, effect) => {
        const everybody = skill!.target === "allEnemies" || skill!.target === "allAllies" || effect.effect === "sweep" ? 1.8 : 1;
        if ("strength" in effect) return all + (effect.effect === "speed" || effect.effect === "empowerExpose" ? effect.strength / 2 : effect.strength) * everybody;
        return all + 15;
      }, 0),
    0,
  );
  return skills * (stats.health / 80) * (stats.attack / 100) * (stats.defense / 100) * (stats.speed / 100) * (1 + stats.luck / 2);
}

const place = ({ region, map }: MapPlace): Cell => ({ x: region.x * WORLD_SIZE.maps + map.x, y: region.y * WORLD_SIZE.maps + map.y });
const mapAt = ({ x, y }: Cell): MapPlace => {
  const { maps } = WORLD_SIZE;
  return { region: { x: Math.floor(x / maps), y: Math.floor(y / maps) }, map: { x: x % maps, y: y % maps } };
};
const SIDES = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;
type Side = keyof typeof SIDES;
const samePlace = (a: MapPlace, b: MapPlace) => mapKey(a) === mapKey(b);

type Browser = Awaited<ReturnType<typeof signUp>>;
/** The same browser, where every answer of the server is looked at as well. */
function watched(browser: Browser, sees: Newcomer["sees"]): Browser {
  if (!sees) return browser;
  const ask = browser.query as (...asked: unknown[]) => Promise<unknown>;
  const query = async (...asked: unknown[]) => {
    const answer = await ask(...asked);
    await sees(answer);
    return answer;
  };
  return new Proxy(browser, { get: (all, name) => (name === "query" ? query : Reflect.get(all, name)) });
}

/** What the clock does, which only the test can move. */
export interface Clock {
  /** Some seconds go by: the time a person needs to press something. */
  wait: (seconds: number) => Promise<void>;
  /** Everybody sleeps until the next morning. */
  sleep: () => Promise<void>;
}

export interface Newcomer {
  name: string;
  classId: string;
  inviteCode: string;
  /** The real-life skills they practise. All of them when it is left out. */
  practises?: readonly LifeSkillId[];
  /** Called with every answer the server gives them, to look at what the screens would show. */
  sees?: (answer: unknown) => Promise<void>;
}

/** Signs somebody up and makes their player. */
export async function realPlayer(t: Game, clock: Clock, { name, classId, inviteCode, practises = LIFE_SKILL_IDS, sees }: Newcomer) {
  const browser = await signUp(t, name);
  const person = watched(browser, sees);
  const starter = await person.mutation(api.players.create, { displayName: name, resetTime: "03:00", timeZone: "Asia/Manila", classId, inviteCode });

  const count = { steps: 0, trips: 0, fights: 0, won: 0, tried: 0, caught: 0, nights: 0, lostBeforeMoving: 0, longestFight: 0 };
  /** While they save their energy they leave every creature they beat, and tick nothing to earn more. */
  const saving = { on: false };
  /** While they train a team they keep those three, and leave every creature they beat. */
  let training = false;
  /** Ways off a map that turned out to be blocked, as the player learned by trying them. */
  const blocked = new Set<string>();

  const here = async (): Promise<Here> => (await person.query(api.walk.here, {}))!;
  const me = async () => (await person.query(api.players.me, {}))!;
  const world = async () => (await person.query(api.walk.worldMap, {}))!;
  const creatures = async (): Promise<Mine[]> =>
    ((await person.query(api.creatures.list, {})) ?? []).filter((one): one is Mine => one.readable && one.locked === null);

  /** Fills this many more glasses, or whatever the task counts, one tap at a time. Answers with the log, once it is there. */
  async function fill(taskId: string, more: number) {
    const before = (await person.query(api.tasks.list, {}))!.tasks.find(({ id }) => id === taskId)!.full!;
    let entry = null;
    for (let place = before + 1; place <= before + more; place += 1) entry = await person.mutation(api.tasks.fill, { taskId, place, full: true });
    return entry;
  }

  /**
   * Ticks everything in their real-life skills that can be ticked today, the biggest of each activity: a very good day.
   * With `upTo` they stop as soon as they have that total level.
   */
  async function tickToday(upTo = Infinity, skills = practises): Promise<number> {
    let ticked = 0;
    for (;;) {
      const { tasks } = (await person.query(api.tasks.list, {}))!;
      const open = tasks
        .filter(({ done, whyNot, tickedInstead, lifeSkillId }) => !done && !whyNot && !tickedInstead && skills.includes(lifeSkillId))
        .sort((a, b) => b.xp - a.xp);
      // One of each activity: a smaller one of the same activity is refused once a bigger one is ticked.
      const biggest = open.filter((task, at) => open.findIndex((one) => one.lifeSkillId === task.lifeSkillId && one.activity === task.activity && one.rhythm === task.rhythm) === at);
      if (biggest.length === 0) return ticked;
      for (const { id, throughTheDay, full = 0 } of biggest) {
        if (upTo < Infinity && (await me()).totalLevel >= upTo) return ticked;
        if (throughTheDay) await fill(id, throughTheDay.times - full);
        else await person.mutation(api.tasks.tick, { taskId: id });
      }
      ticked += biggest.length;
    }
  }

  /** Makes sure of this much energy: first by ticking today's tasks, then by coming back tomorrow. */
  async function earn(energy: number) {
    for (let day = 0; (await me()).energy < energy; day += 1) {
      if (day > 5) throw new Error(`Days of tasks do not give ${energy} energy.`);
      if (saving.on) throw new Error("They saved too little.");
      if ((await tickToday()) > 0) continue;
      await clock.sleep();
      count.nights += 1;
    }
  }

  /** Ticks tasks, day after day, until they have this total level and not a tick more. */
  async function reachLevel(totalLevel: number) {
    for (let day = 0; (await me()).totalLevel < totalLevel; day += 1) {
      if (day > 120) throw new Error("That level is out of reach.");
      await tickToday(totalLevel);
      if ((await me()).totalLevel >= totalLevel) return;
      await clock.sleep();
      count.nights += 1;
    }
  }

  /** Plays a fight to its end, move by move. It can be lost before their first move. Played badly, they only ever rest. */
  async function playFight(encounterId: Id<"encounters">, badly = false): Promise<"win" | "loss"> {
    count.fights += 1;
    let sinceEvent = 0;
    for (let turn = 0; turn < MOST_TURNS; turn += 1) {
      const now = await person.query(api.battles.view, { encounterId, sinceEvent });
      if (now?.status !== "going" && now?.status !== "over") throw new Error("The fight cannot be played.");
      count.longestFight = Math.max(count.longestFight, now.round);
      if (now.status === "over") {
        if (turn === 0) count.lostBeforeMoving += 1;
        if (now.result === "win") count.won += 1;
        return now.result as "win" | "loss";
      }
      sinceEvent = now.eventCount;
      const move = badly ? { skillId: REST_ID } : await t.run(async (ctx) => chosenMove(battleIn((await battleOf(ctx, encounterId))!), rulesForFight((await ctx.db.get(encounterId))!), now.kind === "boss"));
      await person.mutation(api.battles.move, { ...move, seen: now.eventCount });
    }
    throw new Error("The fight does not end.");
  }

  /** Tries the creatures of a won fight that they can pay for, with boosts when there is energy to spare, and leaves the rest. */
  async function capture() {
    const offer = await person.query(api.capture.view, {});
    if (!offer) return;
    for (const { id } of saving.on || training ? [] : offer.creatures) {
      const { energy } = await me();
      // Asked again each time: a skill they have just caught is not new any more, and costs less on the next one.
      const choices = (await person.query(api.capture.view, {}))?.creatures.find((one) => one.id === id)?.choices;
      const choice = choices?.filter((one) => energy >= one.energy && (one.boosts === 0 || energy - one.energy > 150)).at(-1);
      if (!choice) continue;
      const { caught } = await person.mutation(api.capture.attempt, { encounterId: offer.encounterId, wildId: id, boosts: choice.boosts, price: choice.energy });
      count.tried += 1;
      if (caught) count.caught += 1;
    }
    if (await person.query(api.capture.waiting, {})) await person.mutation(api.capture.leaveRest, { encounterId: offer.encounterId });
  }

  /** Puts the best three in the team, of three classes when they can. After losses it tries others of the best. */
  async function chooseTeam(turn = 0) {
    const best = (await creatures()).sort((a, b) => strengthOf(b) - strengthOf(a));
    const isFirst = ({ classId }: Mine, at: number) => best.findIndex((one) => one.classId === classId) === at;
    const line = [...best.filter(isFirst), ...best.filter((one, at) => !isFirst(one, at))].slice(0, 5);
    const teams = line.flatMap((a, i) => line.slice(i + 1).flatMap((b, j) => line.slice(i + j + 2).map((c) => [a, b, c])));
    const team = teams.length > 0 ? teams[turn % teams.length] : best;
    await person.mutation(api.team.choose, { creatureIds: team.map(({ id }) => id) });
  }

  /** Takes one step, if the game allows it, and plays whatever comes of it. */
  async function step(direction: Direction): Promise<{ went: boolean; now: Here }> {
    await earn(1);
    const went = await person.mutation(api.walk.move, { direction }).then(
      () => true,
      () => false,
    );
    let now = await here();
    if (went) count.steps += 1;
    if (now.fight) {
      // They see who stands there first.
      await person.query(api.battles.view, {});
      const { encounterId } = await person.mutation(api.battles.start, {});
      if ((await playFight(encounterId)) === "win") {
        await capture();
        if (!training) await chooseTeam();
      }
      now = await here();
    }
    return { went, now };
  }

  /** Walks up and down until wild creatures stand there, and begins the fight without playing it. */
  async function meetSomebody(): Promise<Id<"encounters">> {
    for (let steps = 0; steps < 500; steps += 1) {
      const ways = [...waysFrom(await here()).values()].filter(({ length }) => length === 1);
      await earn(1);
      await person.mutation(api.walk.move, { direction: ways[steps % ways.length][0] });
      if ((await here()).fight) return (await person.mutation(api.battles.start, {})).encounterId;
    }
    throw new Error("Nobody lives here.");
  }

  /** The way to each tile of this map that can be walked to, as the player sees it on the screen. */
  function waysFrom({ position, tiles }: Here): Map<string, Direction[]> {
    const at = ({ x, y }: Cell) => `${x},${y}`;
    const free = (spot: Position | null) => spot !== null && samePlace(spot, position) && tileAt({ tiles }, spot.tile).walk;
    const ways = new Map<string, Direction[]>([[at(position.tile), []]]);
    const line: Position[] = [position];
    for (const from of line) {
      for (const direction of DIRECTIONS) {
        const to = neighbour(from, direction);
        if (!to || !free(to) || ways.has(at(to.tile))) continue;
        const beside = tilesBeside(from, direction);
        if (beside.length > 0 && !beside.some(free)) continue;
        ways.set(at(to.tile), [...ways.get(at(from.tile))!, direction]);
        line.push(to);
      }
    }
    return ways;
  }

  /** Walks to a tile of this map. A lost fight moves the player, so the way is looked up again. */
  async function walkTo(tile: Cell, now: Here): Promise<Here | null> {
    const start = now.position;
    while (samePlace(now.position, start) && !sameCell(now.position.tile, tile)) {
      const way = waysFrom(now).get(`${tile.x},${tile.y}`);
      if (!way) return null;
      now = (await step(way[0])).now;
    }
    return now;
  }

  /** Leaves this map on one side, by the nearest tile that lets them through. Null when none does. */
  async function leaveBy(side: Side, now: Here): Promise<Here | null> {
    const start = now.position;
    const last = WORLD_SIZE.tiles - 1;
    const onSide = ({ x, y }: Cell) => (side === "up" ? y === 0 : side === "down" ? y === last : side === "left" ? x === 0 : x === last);
    const refused = new Set<string>();
    for (;;) {
      const [nearest] = [...waysFrom(now)]
        .filter(([at]) => !refused.has(at))
        .map(([at, way]) => ({ at, way, tile: { x: Number(at.split(",")[0]), y: Number(at.split(",")[1]) } }))
        .filter(({ tile }) => onSide(tile))
        .sort((a, b) => a.way.length - b.way.length);
      if (!nearest) return null;
      const there = await walkTo(nearest.tile, now);
      if (!there) return null;
      now = there;
      const next = await step(side);
      now = next.now;
      if (!samePlace(now.position, start)) return now;
      if (!next.went) refused.add(nearest.at);
    }
  }

  /** The maps to pass on the way to the nearest map that is wanted, by the world map and what turned out blocked. */
  async function route(now: Here, wanted: (to: MapPlace, visited: boolean, boss: boolean) => boolean) {
    const { regions } = await world();
    const known = regions.flatMap(({ cell, open, maps }) => maps.map((one) => ({ open, region: cell, ...one })));
    const first = place(now.position);
    const line: { at: Cell; sides: Side[] }[] = [{ at: first, sides: [] }];
    const seen = new Set([`${first.x},${first.y}`]);
    for (const { at, sides } of line) {
      const from = mapAt(at);
      const map = known.find((one) => samePlace(one, from))!;
      if (wanted(from, map.visited, map.boss)) return sides;
      for (const side of Object.keys(SIDES) as Side[]) {
        const to = { x: at.x + SIDES[side].x, y: at.y + SIDES[side].y };
        if (to.x < 0 || to.y < 0 || seen.has(`${to.x},${to.y}`)) continue;
        const target = mapAt(to);
        const next = known.find((one) => samePlace(one, target));
        if (!next || !next.open || blocked.has(`${mapKey(from)} ${side}`)) continue;
        // The game says so when a player tries: two regions join in the middle of the side they share.
        if (!sameCell(from.region, target.region) && !isCrossing(from, target)) continue;
        seen.add(`${to.x},${to.y}`);
        line.push({ at: to, sides: [...sides, side] });
      }
    }
    return null;
  }

  /** Walks from map to map until they stand on one that is wanted. False when there is no way left to try. */
  async function goTo(wanted: Parameters<typeof route>[1]): Promise<boolean> {
    let now = await here();
    const sidesFirst = await route(now, wanted);
    // Somewhere they have been, two maps or more away, they travel to. Walking costs about three times as much.
    if (sidesFirst && sidesFirst.length > 1) {
      const to = sidesFirst.reduce((at, side) => ({ x: at.x + SIDES[side].x, y: at.y + SIDES[side].y }), place(now.position));
      const { region, map } = mapAt(to);
      const cost = (await world()).regions.find(({ cell }) => sameCell(cell, region))!.maps.find((one) => sameCell(one.map, map))!.travelCost;
      if (cost !== null) {
        await earn(cost);
        await person.mutation(api.walk.travel, { region, map });
        count.trips += 1;
        return true;
      }
    }
    for (;;) {
      const sides = await route(now, wanted);
      if (sides === null) return false;
      if (sides.length === 0) return true;
      const start = now.position;
      const next = await leaveBy(sides[0], now);
      if (next) {
        // The last map of the way is the one that was wanted. Asking again could say no: it has been visited now.
        if (sides.length === 1) return true;
        now = next;
      } else {
        blocked.add(`${mapKey(start)} ${sides[0]}`);
        now = await here();
      }
    }
  }

  /** Walks from map to map until they have caught this many more. False when it takes them more than `mostDays`. */
  async function hunt(more: number, mostDays: number): Promise<boolean> {
    const { caught, nights } = count;
    const seen = new Set([mapKey((await here()).position)]);
    while (count.caught < caught + more) {
      if (count.nights >= nights + mostDays) return false;
      if (!(await goTo((to) => !seen.has(mapKey(to))))) seen.clear();
      seen.add(mapKey((await here()).position));
    }
    return true;
  }

  /** Looks in one new map after another until the world map shows a boss, then goes and stands on its map. */
  async function findBoss(): Promise<boolean> {
    while (!(await world()).regions.some(({ maps }) => maps.some(({ boss }) => boss))) {
      if (!(await goTo((_, visited) => !visited))) return false;
    }
    return goTo((_, __, boss) => boss);
  }

  /** Goes to a boss, pays, and plays the fight to its end. `where` says in which region, when they know of two. */
  /** Wins this many fights with the team they have, so that its skills become EX. False when that takes too many days. */
  async function train(wins: number, mostDays: number): Promise<boolean> {
    const { won, nights } = count;
    training = true;
    for (let steps = 0; count.won < won + wins && count.nights < nights + mostDays; steps += 1) {
      const ways = [...waysFrom(await here()).values()].filter(({ length }) => length === 1);
      await step(ways[steps % ways.length][0]);
    }
    training = false;
    return count.won >= won + wins;
  }
  async function fightBoss(where: (region: Cell) => boolean = () => true, badly = false): Promise<"win" | "loss" | null> {
    const found = await goTo((to, _, boss) => boss && where(to.region));
    const now = found ? await here() : null;
    const there = now?.boss && (await walkTo(now.boss, now));
    if (!there || !sameCell(there.position.tile, there.boss!)) return null;
    await earn(there.bossOffer!.energy);
    const { encounterId } = await person.mutation(api.bossTile.fight, {});
    return playFight(encounterId, badly);
  }

  return { person, name, starter, count, saving, here, me, world, creatures, fill, tickToday, reachLevel, earn, meetSomebody, playFight, capture, chooseTeam, step, walkTo, goTo, hunt, train, findBoss, fightBoss };
}
export type RealPlayer = Awaited<ReturnType<typeof realPlayer>>;
