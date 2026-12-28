import briaroth from "../content/classes/briaroth.json";
import emberoth from "../content/classes/emberoth.json";
import gravorn from "../content/classes/gravorn.json";
import noctharn from "../content/classes/noctharn.json";
import thalune from "../content/classes/thalune.json";
import zephyrn from "../content/classes/zephyrn.json";
import { creatureClassSchema, type CreatureClass } from "../packages/contracts/src/index.ts";

/**
 * The classes a new player of the practice world can pick from. Every one of them is Jason's file in content/classes/,
 * never a copy. Only convex/theWorld.ts reads this list, so that the sealed world can answer in its place.
 */
export const STARTER_CLASSES: CreatureClass[] = [briaroth, emberoth, gravorn, noctharn, thalune, zephyrn].map((file) =>
  creatureClassSchema.parse(file),
);
