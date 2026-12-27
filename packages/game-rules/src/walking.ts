import { WORLD_SIZE, type Cell, type Position } from "../../contracts/src/index.ts";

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

/** The tile next to this one. Null at the edge of the map. */
export function neighbour(from: Position, direction: Direction): Position | null {
  const x = from.tile.x + STEP[direction].x;
  const y = from.tile.y + STEP[direction].y;
  const inside = (n: number) => n >= 0 && n < WORLD_SIZE.tiles;
  return inside(x) && inside(y) ? { ...from, tile: { x, y } } : null;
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

export type Refusal = "edge" | "no-energy";
export type StepResult<T> = { ok: false; reason: Refusal } | { ok: true; walker: T; energySpent: number };

/** One move (docs/design/world.md section 5). */
export function takeStep<T extends Walker>(walker: T, direction: Direction, settings: WalkSettings): StepResult<T> {
  const position = neighbour(walker.position, direction);
  if (!position) return { ok: false, reason: "edge" };
  const paid = payMoves(walker, 1, settings);
  if (!paid) return { ok: false, reason: "no-energy" };
  return { ok: true, energySpent: paid.energySpent, walker: { ...paid.walker, position } };
}
