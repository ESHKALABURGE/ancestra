import { tileAt, WORLD_SIZE, type Cell, type EncounterResult, type Position, type Region } from "../../contracts/src/index.ts";
import { encounterTableId, findMap, findRegion, isCrossing, sameCell } from "./worldMap.ts";

export type Direction = "up" | "down" | "left" | "right";
const STEP: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export interface WalkSettings {
  /** How many moves one energy buys. They are paid for in batches (D-69). */
  movesPerEnergy: number;
  /** Moves after a fight in which no new one can start. */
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

export type Refusal = "edge" | "not-made" | "no-crossing" | "locked" | "blocked" | "no-energy";
/** `encounterRef` is the encounter table to fight from, or null when the step starts no fight. */
export type StepResult<T> = { ok: false; reason: Refusal } | { ok: true; walker: T; energySpent: number; encounterRef: string | null };

export interface WorldRules {
  world: Region[];
  /** Whether this player may enter a region. */
  isOpen: (region: Region) => boolean;
  settings: WalkSettings;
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
  if (!sameCell(position.region, walker.position.region)) {
    const region = findRegion(rules.world, position.region);
    if (!region) return { ok: false, reason: "not-made" };
    if (!isCrossing(walker.position, position)) return { ok: false, reason: "no-crossing" };
    if (!rules.isOpen(region)) return { ok: false, reason: "locked" };
  }
  const canStand = (at: Position) => tileAt(findMap(rules.world, at), at.tile).walk;
  // Someone already on a blocked tile may walk off over others. It only happens when a map is redrawn under them.
  if (!canStand(position) && canStand(walker.position)) return { ok: false, reason: "blocked" };
  const paid = payMoves(walker, 1, rules.settings);
  if (!paid) return { ok: false, reason: "no-energy" };

  const map = findMap(rules.world, position);
  const { entrance, boss } = map;
  const safeTile = sameCell(position.tile, entrance) || (boss !== undefined && sameCell(position.tile, boss.tile));
  const quiet = walker.quietMovesLeft > 0;
  const type = tileAt(map, position.tile);
  const starts = type.walk && !quiet && !safeTile && roll() < type.encounterChance;
  return {
    ok: true,
    energySpent: paid.energySpent,
    encounterRef: starts ? encounterTableId(findRegion(rules.world, position.region)!, type.creatures) : null,
    walker: { ...paid.walker, position, quietMovesLeft: quiet ? walker.quietMovesLeft - 1 : 0 },
  };
}

/** Where a finished fight leaves the player (docs/design/world.md section 2). Null if they cannot pay to run away. */
export function afterFight<T extends Walker>(
  walker: T,
  result: EncounterResult,
  { world, settings }: Omit<WorldRules, "isOpen">,
): { walker: T; energySpent: number } | null {
  const paid = result === "fled" ? payMoves(walker, settings.runAwayMoves, settings) : { walker, energySpent: 0 };
  if (!paid) return null;
  const { position } = walker;
  return {
    energySpent: paid.energySpent,
    walker: {
      ...paid.walker,
      position: result === "loss" ? { ...position, tile: findMap(world, position).entrance } : position,
      quietMovesLeft: settings.quietMovesAfterFight,
    },
  };
}
