import file from "../content/economy.json";
import { economySchema } from "../packages/contracts/src/index.ts";

/**
 * What everything costs in energy. The amounts are Jasper's and live only in content/economy.json (D-47).
 * A file that breaks a rule stops the server from starting, so a wrong price never reaches a player.
 */
export const ENERGY_COSTS = economySchema.parse(file).energyCosts;
