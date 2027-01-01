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
import type * as battleShape from "../battleShape.js";
import type * as battles from "../battles.js";
import type * as bossEncounters from "../bossEncounters.js";
import type * as bossFights from "../bossFights.js";
import type * as bossSettings from "../bossSettings.js";
import type * as bossTile from "../bossTile.js";
import type * as bosses from "../bosses.js";
import type * as breeding from "../breeding.js";
import type * as breedingSettings from "../breedingSettings.js";
import type * as calendar from "../calendar.js";
import type * as capture from "../capture.js";
import type * as captureSettings from "../captureSettings.js";
import type * as captureShape from "../captureShape.js";
import type * as challengeSettings from "../challengeSettings.js";
import type * as challengeShape from "../challengeShape.js";
import type * as challenges from "../challenges.js";
import type * as classes from "../classes.js";
import type * as contest from "../contest.js";
import type * as creatureLock from "../creatureLock.js";
import type * as creatureRegions from "../creatureRegions.js";
import type * as creatures from "../creatures.js";
import type * as crons from "../crons.js";
import type * as discovery from "../discovery.js";
import type * as disputed from "../disputed.js";
import type * as draft from "../draft.js";
import type * as draftSettings from "../draftSettings.js";
import type * as draftShape from "../draftShape.js";
import type * as economy from "../economy.js";
import type * as eggShape from "../eggShape.js";
import type * as encounterTables from "../encounterTables.js";
import type * as energy from "../energy.js";
import type * as energyScale from "../energyScale.js";
import type * as errorSettings from "../errorSettings.js";
import type * as errors from "../errors.js";
import type * as exProgress from "../exProgress.js";
import type * as faces from "../faces.js";
import type * as family from "../family.js";
import type * as familyRecords from "../familyRecords.js";
import type * as feed from "../feed.js";
import type * as fightEnd from "../fightEnd.js";
import type * as fights from "../fights.js";
import type * as lifeSkills from "../lifeSkills.js";
import type * as http from "../http.js";
import type * as invites from "../invites.js";
import type * as lockedRegion from "../lockedRegion.js";
import type * as matchSettings from "../matchSettings.js";
import type * as matchShape from "../matchShape.js";
import type * as matchTimer from "../matchTimer.js";
import type * as matches from "../matches.js";
import type * as objections from "../objections.js";
import type * as photos from "../photos.js";
import type * as pictures from "../pictures.js";
import type * as players from "../players.js";
import type * as presence from "../presence.js";
import type * as presenceSettings from "../presenceSettings.js";
import type * as presenceShape from "../presenceShape.js";
import type * as progress from "../progress.js";
import type * as record from "../record.js";
import type * as recordSettings from "../recordSettings.js";
import type * as reset from "../reset.js";
import type * as restore from "../restore.js";
import type * as sealedFile from "../sealedFile.js";
import type * as sealedWorld from "../sealedWorld.js";
import type * as sealedWorldFile from "../sealedWorldFile.js";
import type * as seasonReady from "../seasonReady.js";
import type * as session from "../session.js";
import type * as settings from "../settings.js";
import type * as skillMaps from "../skillMaps.js";
import type * as starter from "../starter.js";
import type * as starterClasses from "../starterClasses.js";
import type * as tasks from "../tasks.js";
import type * as team from "../team.js";
import type * as testServer from "../testServer.js";
import type * as testTools from "../testTools.js";
import type * as testingHelp from "../testingHelp.js";
import type * as tournamentSettings from "../tournamentSettings.js";
import type * as tournamentShape from "../tournamentShape.js";
import type * as tournaments from "../tournaments.js";
import type * as theWorld from "../theWorld.js";
import type * as toldEndings from "../toldEndings.js";
import type * as unlocks from "../unlocks.js";
import type * as users from "../users.js";
import type * as wagerCaps from "../wagerCaps.js";
import type * as walk from "../walk.js";
import type * as walkSettings from "../walkSettings.js";
import type * as wildGroup from "../wildGroup.js";
import type * as world from "../world.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  battleShape: typeof battleShape;
  battles: typeof battles;
  bossEncounters: typeof bossEncounters;
  bossFights: typeof bossFights;
  bossSettings: typeof bossSettings;
  bossTile: typeof bossTile;
  bosses: typeof bosses;
  breeding: typeof breeding;
  breedingSettings: typeof breedingSettings;
  calendar: typeof calendar;
  capture: typeof capture;
  captureSettings: typeof captureSettings;
  captureShape: typeof captureShape;
  challengeSettings: typeof challengeSettings;
  challengeShape: typeof challengeShape;
  challenges: typeof challenges;
  classes: typeof classes;
  contest: typeof contest;
  creatureLock: typeof creatureLock;
  creatureRegions: typeof creatureRegions;
  creatures: typeof creatures;
  crons: typeof crons;
  discovery: typeof discovery;
  disputed: typeof disputed;
  draft: typeof draft;
  draftSettings: typeof draftSettings;
  draftShape: typeof draftShape;
  economy: typeof economy;
  eggShape: typeof eggShape;
  encounterTables: typeof encounterTables;
  energy: typeof energy;
  energyScale: typeof energyScale;
  errorSettings: typeof errorSettings;
  errors: typeof errors;
  exProgress: typeof exProgress;
  faces: typeof faces;
  family: typeof family;
  familyRecords: typeof familyRecords;
  feed: typeof feed;
  fightEnd: typeof fightEnd;
  fights: typeof fights;
  lifeSkills: typeof lifeSkills;
  http: typeof http;
  invites: typeof invites;
  lockedRegion: typeof lockedRegion;
  matchSettings: typeof matchSettings;
  matchShape: typeof matchShape;
  matchTimer: typeof matchTimer;
  matches: typeof matches;
  objections: typeof objections;
  photos: typeof photos;
  pictures: typeof pictures;
  players: typeof players;
  presence: typeof presence;
  presenceSettings: typeof presenceSettings;
  presenceShape: typeof presenceShape;
  progress: typeof progress;
  record: typeof record;
  recordSettings: typeof recordSettings;
  reset: typeof reset;
  restore: typeof restore;
  sealedFile: typeof sealedFile;
  sealedWorld: typeof sealedWorld;
  sealedWorldFile: typeof sealedWorldFile;
  seasonReady: typeof seasonReady;
  session: typeof session;
  settings: typeof settings;
  skillMaps: typeof skillMaps;
  starter: typeof starter;
  starterClasses: typeof starterClasses;
  tasks: typeof tasks;
  team: typeof team;
  testServer: typeof testServer;
  testTools: typeof testTools;
  testingHelp: typeof testingHelp;
  tournamentSettings: typeof tournamentSettings;
  tournamentShape: typeof tournamentShape;
  tournaments: typeof tournaments;
  theWorld: typeof theWorld;
  toldEndings: typeof toldEndings;
  unlocks: typeof unlocks;
  users: typeof users;
  wagerCaps: typeof wagerCaps;
  walk: typeof walk;
  walkSettings: typeof walkSettings;
  wildGroup: typeof wildGroup;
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
