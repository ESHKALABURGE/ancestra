import { WORLD_SIZE, type Cell, type Position, type Region } from "../../contracts/src/index.ts";
import { findRegion, isCrossing, sameCell } from "./worldMap.ts";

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
}

/** The part of a player that walking changes. */
export interface Walker {
  position: Position;
  energy: number;
  movesLeft: number;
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
  { movesPerEnergy }: WalkSettings,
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

export type Refusal = "edge" | "not-made" | "no-crossing" | "locked" | "no-energy";
export type StepResult<T> = { ok: false; reason: Refusal } | { ok: true; walker: T; energySpent: number };

export interface WorldRules {
  world: Region[];
  /** Whether this player may enter a region. */
  isOpen: (region: Region) => boolean;
  settings: WalkSettings;
}

/** One move (docs/design/world.md sections 1 and 5). */
export function takeStep<T extends Walker>(walker: T, direction: Direction, rules: WorldRules): StepResult<T> {
  const position = neighbour(walker.position, direction);
  if (!position) return { ok: false, reason: "edge" };
  if (!sameCell(position.region, walker.position.region)) {
    const region = findRegion(rules.world, position.region);
    if (!region) return { ok: false, reason: "not-made" };
    if (!isCrossing(walker.position, position)) return { ok: false, reason: "no-crossing" };
    if (!rules.isOpen(region)) return { ok: false, reason: "locked" };
  }
  const paid = payMoves(walker, 1, rules.settings);
  if (!paid) return { ok: false, reason: "no-energy" };
  return { ok: true, energySpent: paid.energySpent, walker: { ...paid.walker, position } };
}
