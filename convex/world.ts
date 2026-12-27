import lockedRegion from "../content/regions/locked-region.json";
import region1 from "../content/regions/region-1.json";
import region2 from "../content/regions/region-2.json";
import { regionSchema, type Position, type Region } from "../packages/contracts/src/index.ts";
import { findMap } from "../packages/game-rules/src/worldMap.ts";

export const WORLD: Region[] = [region1, region2, lockedRegion].map((file) => regionSchema.parse(file));

/** Where everyone starts: the entrance of the middle map of the middle region (D-66). */
const middle = { x: 1, y: 1 };
export const START: Position = {
  region: middle,
  map: middle,
  tile: findMap(WORLD, { region: middle, map: middle }).entrance,
};

/** A gated region also needs a boss win and a total level, which do not exist yet (#114, #116). Until then it is shut. */
export const isOpen = (region: Region) => region.access.kind === "open";
