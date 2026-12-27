import type { Position } from "../packages/contracts/src/index.ts";

/** Where everyone starts: the entrance of the middle map of the middle region (D-66). */
export const START: Position = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } };

/** How a map is written in a player's list of visited maps. */
export const mapKey = ({ region, map }: Position) => `${region.x},${region.y}/${map.x},${map.y}`;
