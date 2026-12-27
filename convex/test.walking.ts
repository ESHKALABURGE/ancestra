import { ConvexError } from "convex/values";
import { mapKey } from "../packages/game-rules/src/worldMap.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { emptyGame, newPlayer } from "./test.setup";
import { START } from "./world";

const NEXT_MAP = { region: START.region, map: { x: 0, y: 1 } };

/**
 * Puts a player on the start tile with energy and a second map they have been to, then really takes one step and
 * one fast travel for them. Says how each went, "walked" or the server's refusal, and what the walking screen is told.
 */
export async function tryToWalk(t: ReturnType<typeof emptyGame>, { person, id }: { person: Awaited<ReturnType<typeof newPlayer>>; id: Id<"players"> }) {
  const visitedMaps = [mapKey(START), mapKey({ ...START, ...NEXT_MAP })];
  await t.run((ctx) => ctx.db.patch(id, { position: START, visitedMaps, energy: 30, quietMovesLeft: 9 }));
  const { canMove, contest } = (await person.query(api.walk.here, {}))!;
  const how = (went: Promise<unknown>) =>
    went.then(
      () => "walked",
      (error: unknown) => {
        if (error instanceof ConvexError) return String(error.data);
        throw error;
      },
    );
  const step = await how(person.mutation(api.walk.move, { direction: "up" }));
  const travel = await how(person.mutation(api.walk.travel, NEXT_MAP));
  return { canMove, reason: contest?.reason ?? null, step, travel };
}

export const WALKS = { canMove: true, reason: null, step: "walked", travel: "walked" };
/** What a player in a draft or a match gets: the same sentence from the server and on the screen. */
export const stoppedBy = (kind: "draft" | "match") => {
  const reason = `You are in a ${kind}. Finish it on the PvP screen before you walk on.`;
  return { canMove: false, reason, step: reason, travel: reason };
};
