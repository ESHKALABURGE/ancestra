import ultras from "../content/ultras.json";
import { creatureClassSchema, type CreatureClass } from "../packages/contracts/src/index.ts";

// The ultra skills of the practice world: stand-ins, one for each part (docs/decisions/2027-01-01-the-awakened-boss.md).
// The real ones are inside the sealed world's own file. They have the shape of a class file so that everything that
// reads a skill reads them too, and no creature is ever of that class (packages/game-rules/src/creature/rare-parts.ts).
export const ULTRAS: CreatureClass = creatureClassSchema.parse(ultras);
