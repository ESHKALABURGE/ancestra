import { tileAt, WORLD_SIZE, type Cell, type EncounterResult, type Position, type Region } from "../../contracts/src/index.ts";
import { encounterTableId, entrancesOf, findMap, findRegion, isCrossing, sameCell } from "./worldMap.ts";

const STEP = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  "up-left": { x: -1, y: -1 },
  "up-right": { x: 1, y: -1 },
  "down-left": { x: -1, y: 1 },
  "down-right": { x: 1, y: 1 },
} satisfies Record<string, Cell>;
export type Direction = keyof typeof STEP;
export const DIRECTIONS = Object.keys(STEP) as Direction[];

export interface WalkSettings {
  /** How many moves one energy buys. They are paid for in batches (D-69). */
  movesPerEnergy: number;
  /** Moves after a fight in which no new one can start. The game uses 0 (#365). */
  quietMovesAfterFight: number;
  /** What running away costs, in moves. */
  runAwayMoves: number;
}

/** The part of a player that walking changes. */
export interface Walker {
  position: Position;
  energy: number;
  movesLeft: number;
  quietMovesLeft: number;
}

/** The tile next to this one, on the next map or in the next region at an edge. Null at the edge of the world. */
export function neighbour(from: Position, direction: Direction): Position | null {
  const { regions, maps, tiles } = WORLD_SIZE;
  const along = (axis: "x" | "y") => {
    // Count tiles from the edge of the whole world, take the step, then split the number up again.
    const tile = (from.region[axis] * maps + from.map[axis]) * tiles + from.tile[axis] + STEP[direction][axis];
    if (tile < 0 || tile >= regions * maps * tiles) return null;
    const map = Math.floor(tile / tiles);
    return { region: Math.floor(map / maps), map: map % maps, tile: tile % tiles };
  };
  const x = along("x");
  const y = along("y");
  if (!x || !y) return null;
  return { region: { x: x.region, y: y.region }, map: { x: x.map, y: y.map }, tile: { x: x.tile, y: y.tile } };
}

/** The two tiles a diagonal step passes between. A straight step has none. */
export function tilesBeside(from: Position, direction: Direction): Position[] {
  const { x, y } = STEP[direction];
  if (!x || !y) return [];
  return [neighbour(from, x < 0 ? "left" : "right"), neighbour(from, y < 0 ? "up" : "down")].filter((at) => at !== null);
}

/** Pays for some moves, buying whole batches when the paid ones run out. Null if it cannot be paid. */
export function payMoves<T extends Pick<Walker, "energy" | "movesLeft">>(
  walker: T,
  moves: number,
  { movesPerEnergy }: Pick<WalkSettings, "movesPerEnergy">,
): { walker: T; energySpent: number } | null {
  const energySpent = Math.ceil(Math.max(0, moves - walker.movesLeft) / movesPerEnergy);
  if (energySpent > 0 && walker.energy < energySpent) return null;
  return {
    walker: {
      ...walker,
      energy: walker.energy - energySpent,
      movesLeft: walker.movesLeft + energySpent * movesPerEnergy - moves,
    },
    energySpent,
  };
}

export type Refusal = "edge" | "not-made" | "no-crossing" | "locked" | "blocked" | "corner" | "no-energy";
/** `encounterRef` is the encounter table to fight from, or null when the step starts no fight. */
export type StepResult<T> = { ok: false; reason: Refusal } | { ok: true; walker: T; energySpent: number; encounterRef: string | null };

export interface WorldRules {
  world: Region[];
  /** Whether this player may enter a region. */
  isOpen: (region: Region) => boolean;
  settings: WalkSettings;
}

/** Why a straight step between two tiles is not allowed, or null if it is. */
function straightRefusal(from: Position, to: Position, { world, isOpen }: Omit<WorldRules, "settings">): Refusal | null {
  if (!sameCell(to.region, from.region)) {
    const region = findRegion(world, to.region);
    if (!region) return "not-made";
    if (!isCrossing(from, to)) return "no-crossing";
    if (!isOpen(region)) return "locked";
  }
  const canStand = (at: Position) => tileAt(findMap(world, at), at.tile).walk;
  // Someone already on a blocked tile may walk off over others. It only happens when a map is redrawn under them.
  return !canStand(to) && canStand(from) ? "blocked" : null;
}

/**
 * Why a step is not allowed, or null if it is. A diagonal step is allowed only when two straight steps could make it.
 * So nobody slips between two blocked tiles, or round the crossing between two regions.
 */
function refusal(from: Position, to: Position, direction: Direction, rules: WorldRules): Refusal | null {
  const beside = tilesBeside(from, direction);
  if (beside.length === 0) return straightRefusal(from, to, rules);
  const refusals = beside.map((side) => {
    const first = straightRefusal(from, side, rules);
    // A blocked tile beside the player is not the tile they asked for, so it is told apart.
    return first === "blocked" ? "corner" : (first ?? straightRefusal(side, to, rules));
  });
  if (refusals.includes(null)) return null;
  // The most useful thing to be told: a locked region is one the player can still open.
  if (refusals.includes("locked")) return "locked";
  return refusals.find((reason) => reason !== "corner") ?? (tileAt(findMap(rules.world, to), to.tile).walk ? "corner" : "blocked");
}

/** One move (docs/design/world.md sections 1, 5 and 6). `roll` gives a random number from 0 up to 1. */
export function takeStep<T extends Walker>(
  walker: T,
  direction: Direction,
  rules: WorldRules,
  roll: () => number,
): StepResult<T> {
  const position = neighbour(walker.position, direction);
  if (!position) return { ok: false, reason: "edge" };
  const reason = refusal(walker.position, position, direction, rules);
  if (reason) return { ok: false, reason };
  const paid = payMoves(walker, 1, rules.settings);
  if (!paid) return { ok: false, reason: "no-energy" };

  const map = findMap(rules.world, position);
  const { boss } = map;
  const safeTile = boss !== undefined && sameCell(position.tile, boss.tile);
  const quiet = walker.quietMovesLeft > 0;
  const type = tileAt(map, position.tile);
  const starts = type.walk && type.creatures !== null && !quiet && !safeTile && roll() < type.encounterChance;
  return {
    ok: true,
    energySpent: paid.energySpent,
    encounterRef: starts ? encounterTableId(findRegion(rules.world, position.region)!, type.creatures) : null,
    walker: { ...paid.walker, position, quietMovesLeft: quiet ? walker.quietMovesLeft - 1 : 0 },
  };
}

type AfterFight<T> = { walker: T; energySpent: number } | null;

/**
 * Where a finished fight leaves the player (docs/design/world.md section 2). Null if they cannot pay to run away.
 * After a loss `roll`, a random number from 0 up to 1, picks which of the map's entrances they wake up on. A fight
 * that may have been lost cannot be passed in without it.
 */
export function afterFight<T extends Walker>(walker: T, result: Exclude<EncounterResult, "loss">, rules: Omit<WorldRules, "isOpen">): AfterFight<T>;
export function afterFight<T extends Walker>(walker: T, result: EncounterResult, rules: Omit<WorldRules, "isOpen">, roll: () => number): AfterFight<T>;
export function afterFight<T extends Walker>(
  walker: T,
  result: EncounterResult,
  { world, settings }: Omit<WorldRules, "isOpen">,
  roll: () => number = () => 0,
): AfterFight<T> {
  const paid = result === "fled" ? payMoves(walker, settings.runAwayMoves, settings) : { walker, energySpent: 0 };
  if (!paid) return null;
  const { position } = walker;
  const wakeUp = () => {
    const entrances = entrancesOf(findMap(world, position));
    return entrances[Math.floor(roll() * entrances.length)];
  };
  return {
    energySpent: paid.energySpent,
    walker: {
      ...paid.walker,
      position: result === "loss" ? { ...position, tile: wakeUp() } : position,
      quietMovesLeft: settings.quietMovesAfterFight,
    },
  };
}
