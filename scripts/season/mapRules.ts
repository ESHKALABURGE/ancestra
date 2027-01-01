import { ALL_MAP_ATMOSPHERES } from "../../apps/web/src/screens/worldLandmarks/registry";
import { tileAt, TILE_TYPES, WORLD_SIZE, type Cell, type Position, type Region, type TileSymbol, type WorldMap } from "../../packages/contracts/src/index.ts";
import { mapsAway } from "../../packages/game-rules/src/travel";
import { DIRECTIONS, takeStep } from "../../packages/game-rules/src/walking";
import { entrancesOf, findMap, mapKey, sameCell, START_MAP } from "../../packages/game-rules/src/worldMap";
import { sideEntranceProblems } from "../entrance-checks";
import { crossingProblems, drawingProblems, mapProblems, safePathProblems } from "../map-checks";
import type { Candidate, Practice } from "./candidate";
import { LIMITS, type Range } from "./limits";
import type { Finding, RuleName } from "./rules";

export const within = (value: number, [least, most]: Range) => value >= least && value <= most;
const LAST = WORLD_SIZE.tiles - 1;
const MIDDLE = { x: Math.floor(WORLD_SIZE.tiles / 2), y: Math.floor(WORLD_SIZE.tiles / 2) };
const BOSS_REGION = "region-2";
const AWAKENED_REGION = "locked-region";
/** The sides of each region that lead nowhere: the island's coast and cliffs (docs/design/world.md section 1.1). */
const SHUT = { "region-1": ["top", "bottom", "right"], "region-2": ["bottom", "left"], "locked-region": ["top", "left", "right"] } as Record<string, string[]>;

const tilesOf = (region: Region) => region.maps.flatMap(({ tiles }) => [...tiles.join("")]) as TileSymbol[];
const nameOf = (region: Region, { map }: WorldMap) => `${region.id}: map ${map.x},${map.y}`;

/** How many steps each tile of the world is from the start, taking real steps with every region open and no fights. */
function stepsFromStart(world: Region[]): Map<string, number> {
  const rules = { world, isOpen: () => true, settings: { stepEnergy: 0, quietMovesAfterFight: 0, runAwayEnergy: 0 } };
  const start: Position = { ...START_MAP, tile: findMap(world, START_MAP).entrance };
  const steps = new Map([[tileKey(start), 0]]);
  const queue = [start];
  for (const at of queue) {
    for (const direction of DIRECTIONS) {
      const step = takeStep({ position: at, energy: 0, quietMovesLeft: 0 }, direction, rules, () => 1);
      if (!step.ok || steps.has(tileKey(step.walker.position))) continue;
      steps.set(tileKey(step.walker.position), steps.get(tileKey(at))! + 1);
      queue.push(step.walker.position);
    }
  }
  return steps;
}
const tileKey = (at: Position) => `${mapKey(at)}/${at.tile.x},${at.tile.y}`;

function whereBossIs(regions: Region[]) {
  const all = regions.flatMap((region) => region.maps.flatMap((map) => (map.boss ? [{ region, map, boss: map.boss }] : [])));
  return all.map((found) => ({ ...found, at: { region: found.region.cell, map: found.map.map, tile: found.boss.tile } }));
}

/** The fights 500 energy of walking gives, if a player walks everywhere equally. */
const fightsADay = (region: Region) => {
  const chances = tilesOf(region).flatMap((tile): number[] => {
    const type = TILE_TYPES[tile];
    return type.walk ? [type.encounterChance] : [];
  });
  return (500 * chances.reduce((sum, chance) => sum + chance, 0)) / chances.length;
};

/** Which regions and tile types a kind of landmark stands on in the practice world. */
function landmarkPlaces() {
  const known = new Map<string, { regions: Set<string>; tiles: Set<string> }>();
  for (const { regionId, landmarks } of ALL_MAP_ATMOSPHERES) {
    for (const { kind, anchorTile } of landmarks) {
      const row = known.get(kind) ?? { regions: new Set(), tiles: new Set() };
      row.regions.add(regionId);
      row.tiles.add(anchorTile);
      known.set(kind, row);
    }
  }
  return known;
}
export const LANDMARK_PLACES = landmarkPlaces();

/** Every piece of safe path in a region: tiles that touch, over a corner too, because a player can step that way. */
function pathPieces(region: Region): number[] {
  const left = new Set(region.maps.flatMap(({ map, tiles }) => tiles.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === "+" ? [`${map.x * 15 + x},${map.y * 15 + y}`] : [])))));
  const pieces: number[] = [];
  for (const first of left) {
    const piece = [first];
    left.delete(first);
    for (const at of piece) {
      const [x, y] = at.split(",").map(Number);
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        const near = `${x + dx},${y + dy}`;
        if (left.delete(near)) piece.push(near);
      }
    }
    pieces.push(piece.length);
  }
  return pieces;
}

/** Says which tile is wrong. It works on a map whose shape is wrong too. */
export const drawingFindings = (regions: Region[]): Finding[] =>
  regions.flatMap((region) => drawingProblems(region).map((problem) => ({ rule: "map-drawing", detail: `${region.id}: ${problem}` })));

/** The rules for maps, from docs/design/world.md and docs/design/season-seed.md section 2.2. */
export function mapFindings({ regions }: Pick<Candidate, "regions">, practice: Practice): Finding[] {
  const findings: Finding[] = [];
  const say = (rule: RuleName, details: string | string[]) => findings.push(...[details].flat().map((detail) => ({ rule, detail })));

  /** The id of the boss may change: it is only a name inside the world file. */
  const fixed = (all: Region[]) =>
    JSON.stringify(all.map(({ id, label, cell, access, modifier }) => [id, label, cell, access.kind, access.kind === "gated" ? access.unlockId : null, modifier ?? null]));
  if (fixed(regions) !== fixed(practice.regions)) {
    say("regions-same", "a region is missing, in another order, or has another name, place, lock or modifier");
    return findings;
  }

  const files = regions.map((data) => ({ path: data.id, data }));
  say("map-reach", regions.flatMap((region) => region.maps.flatMap((map) => mapProblems(map).map((problem) => `${region.id}: ${problem}`))));
  say("map-edges", crossingProblems(files));
  say("map-entrances", sideEntranceProblems(files));
  for (const region of regions) {
    for (const map of region.maps) if (!sameCell(map.entrance, MIDDLE)) say("map-entrances", `${nameOf(region, map)}: the main entrance is not the middle tile`);
  }

  const steps = stepsFromStart(regions);
  for (const region of regions) {
    for (const map of region.maps) {
      let missed = 0;
      map.tiles.forEach((row, y) => [...row].forEach((_, x) => {
        if (tileAt(map, { x, y }).walk && !steps.has(tileKey({ region: region.cell, map: map.map, tile: { x, y } }))) missed += 1;
      }));
      if (missed > 0) say("map-walked", `${nameOf(region, map)}: ${missed} open tiles cannot be walked to from the start`);
    }
  }

  for (const region of regions) {
    const practiceRegion = practice.regions.find(({ id }) => id === region.id)!;
    for (const map of region.maps) {
      const sides = {
        top: map.map.y === 0 && [...map.tiles[0]],
        bottom: map.map.y === WORLD_SIZE.maps - 1 && [...map.tiles[LAST]],
        left: map.map.x === 0 && map.tiles.map((row) => row[0]),
        right: map.map.x === WORLD_SIZE.maps - 1 && map.tiles.map((row) => row[LAST]),
      } as Record<string, string[] | false>;
      for (const side of SHUT[region.id]) {
        if (sides[side] && (sides[side] as string[]).some((tile) => TILE_TYPES[tile as TileSymbol].walk)) say("island", `${nameOf(region, map)}: its ${side} edge is open, and leads nowhere`);
      }
      const before = findMap(practice.regions, { region: region.cell, map: map.map }).tiles.join("");
      const changed = [...map.tiles.join("")].filter((tile, i) => tile !== before[i]).length / before.length;
      if (changed < LIMITS.leastNewTiles) say("maps-new", `${nameOf(region, map)}: only ${Math.round(changed * 100)} in 100 tiles are new`);
    }
    const allowed = new Set(tilesOf(practiceRegion));
    const strange = [...new Set(tilesOf(region))].filter((tile) => !allowed.has(tile));
    if (strange.length > 0) say("tile-types", `${region.id} has ${strange.join(" ")}, and may only have ${[...allowed].join(" ")}`);
    const times = fightsADay(region) / fightsADay(practiceRegion);
    if (!within(times, LIMITS.fightsADayTimes)) say("fights-a-day", `${region.id}: ${times.toFixed(2)} times as many fights as today, and it should be ${LIMITS.fightsADayTimes.join(" to ")}`);
  }

  say("safe-path", safePathProblems(files));
  say("safe-path", roadProblems(regions));
  say("landmarks", landmarkProblems(regions));
  bossRules(regions, practice, steps, say);
  return findings;
}

/** How much safe path there is, and where (docs/design/world.md section 6.5). */
function roadProblems(regions: Region[]): string[] {
  const problems: string[] = [];
  const [one, two, three] = regions.map(pathPieces);
  const total = (pieces: number[]) => pieces.reduce((sum, piece) => sum + piece, 0);
  const { regionOneTimesRegionTwo, mostTilesInOnePieceOfRegionTwo } = LIMITS.safePath;
  if (total(one) <= regionOneTimesRegionTwo * total(two)) problems.push(`region 1 needs more than ${regionOneTimesRegionTwo} times the safe path of region 2`);
  if (two.length === 0 || two.some((piece) => piece > mostTilesInOnePieceOfRegionTwo)) problems.push(`region 2 has only loose pieces of at most ${mostTilesInOnePieceOfRegionTwo} tiles, and at least one`);
  if (three.length > 0) problems.push("the locked region has no safe path");
  const road = regions[0].maps.map(({ map, tiles }) => ({ away: Math.abs(map.x - 1) + Math.abs(map.y - 1), tiles: tiles.join("").split("+").length - 1 }));
  const at = (away: number) => road.filter((map) => map.away === away).map(({ tiles }) => tiles);
  if (road.some(({ tiles }) => tiles === 0)) problems.push("every map of region 1 has some safe path");
  if (Math.min(...at(0)) <= Math.max(...at(1)) || Math.min(...at(1)) <= Math.max(...at(2))) problems.push("the start map has the most safe path, then the four maps beside it, then the corners");
  for (const region of regions) {
    for (const map of region.maps) {
      const edge = map.tiles[0] + map.tiles[LAST] + map.tiles.map((row) => row[0] + row[LAST]).join("");
      if (edge.includes("+")) problems.push(`${nameOf(region, map)}: the safe path stops short of every edge`);
    }
  }
  return problems;
}

function landmarkProblems(regions: Region[]): string[] {
  return regions.flatMap((region) =>
    region.maps.flatMap((map) => {
      const landmarks = map.landmarks ?? [];
      const name = nameOf(region, map);
      const problems: string[] = [];
      if (!within(landmarks.length, LIMITS.landmarksOnAMap)) problems.push(`${name}: it has ${landmarks.length} landmarks, and should have ${LIMITS.landmarksOnAMap.join(" to ")}`);
      if (new Set(landmarks.map(({ x, y }) => `${x},${y}`)).size !== landmarks.length) problems.push(`${name}: two landmarks share a tile`);
      const kept: Cell[] = [...entrancesOf(map), ...(map.boss ? [map.boss.tile] : [])];
      for (const { x, y, kind, label } of landmarks) {
        const place = LANDMARK_PLACES.get(kind);
        const tile = map.tiles[y][x];
        if (!place?.regions.has(region.id)) problems.push(`${name}: ${kind} does not belong in this region`);
        else if (!place.tiles.has(tile)) problems.push(`${name}: ${kind} at ${x},${y} is on ${tile}, and belongs on ${[...place.tiles].join(" ")}`);
        if (kept.some((cell) => sameCell(cell, { x, y }))) problems.push(`${name}: ${kind} at ${x},${y} is on an entrance or the boss's tile`);
        if (!label?.trim() || /[—\d]/.test(label)) problems.push(`${name}: ${kind} at ${x},${y} needs a label without numbers or long dashes`);
      }
      return problems;
    }),
  );
}

function bossRules(regions: Region[], practice: Practice, steps: Map<string, number>, say: (rule: RuleName, details: string) => void) {
  const found = whereBossIs(regions);
  const gate = regions.flatMap(({ access }) => (access.kind === "gated" ? [access.bossRef] : []));
  const inRegion = (id: string) => found.filter(({ region }) => region.id === id);
  const [boss] = inRegion(BOSS_REGION);
  if (found.length !== 2 || !boss || inRegion(AWAKENED_REGION).length !== 1 || gate.some((bossRef) => bossRef !== boss.boss.bossRef)) {
    say("boss-place", "there has to be one boss in region 2, which opens the locked region, and the awakened one there");
    return;
  }
  const { tile } = boss.boss;
  const away = Math.abs(tile.x - boss.map.entrance.x) + Math.abs(tile.y - boss.map.entrance.y);
  if (away === 0 || away > LIMITS.mostStepsBossToEntrance) say("boss-place", `the boss is ${away} steps from the main entrance, and should be 1 to ${LIMITS.mostStepsBossToEntrance}`);

  const maps = mapsAway(START_MAP, regions, () => true).get(mapKey(boss.at)) ?? Infinity;
  if (!within(maps, LIMITS.bossMapsAway)) say("boss-distance", `the boss is ${maps} maps from the start, and should be ${LIMITS.bossMapsAway.join(" to ")}`);
  const today = stepsFromStart(practice.regions).get(tileKey(whereBossIs(practice.regions).find(({ region }) => region.id === BOSS_REGION)!.at))!;
  const times = (steps.get(tileKey(boss.at)) ?? Infinity) / today;
  if (!within(times, LIMITS.bossStepsTimes)) say("boss-distance", `the way to the boss is ${times.toFixed(2)} times as long as today, and should be ${LIMITS.bossStepsTimes.join(" to ")}`);
}
