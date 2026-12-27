import starter from "../content/starter.json";
import type { Creature, Gene } from "../packages/contracts/src/index.ts";

/** The five genes of a new player's first creature, from content/starter.json. None of them is EX. */
export function starterGenes(): Creature["genes"] {
  const gene = (skillId: string): Gene => ({ skillId, ex: false, exPoints: 0 });
  const { crown, eyes, arms, mantle, tail } = starter.genes;
  return { crown: gene(crown), eyes: gene(eyes), arms: gene(arms), mantle: gene(mantle), tail: gene(tail) };
}
