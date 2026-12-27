/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as bosses from "../bosses.js";
import type * as crons from "../crons.js";
import type * as energy from "../energy.js";
import type * as feed from "../feed.js";
import type * as fightEnd from "../fightEnd.js";
import type * as fights from "../fights.js";
import type * as players from "../players.js";
import type * as reset from "../reset.js";
import type * as sealedFile from "../sealedFile.js";
import type * as session from "../session.js";
import type * as settings from "../settings.js";
import type * as standIns from "../standIns.js";
import type * as starter from "../starter.js";
import type * as tasks from "../tasks.js";
import type * as unlocks from "../unlocks.js";
import type * as users from "../users.js";
import type * as walk from "../walk.js";
import type * as world from "../world.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  bosses: typeof bosses;
  crons: typeof crons;
  energy: typeof energy;
  feed: typeof feed;
  fightEnd: typeof fightEnd;
  fights: typeof fights;
  players: typeof players;
  reset: typeof reset;
  sealedFile: typeof sealedFile;
  session: typeof session;
  settings: typeof settings;
  standIns: typeof standIns;
  starter: typeof starter;
  tasks: typeof tasks;
  unlocks: typeof unlocks;
  users: typeof users;
  walk: typeof walk;
  world: typeof world;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
