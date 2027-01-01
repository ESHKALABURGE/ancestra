import { ConvexError } from "convex/values";
import type { BodyPart, CreatureSkill } from "../packages/contracts/src/index.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isAwakened } from "./bossFights";
import { discover } from "./discovery";
import { ultraClass } from "./theWorld";

// Echoes (docs/decisions/2027-01-01-the-awakened-boss.md, docs/design/breeding-ex.md 1.8). Every win against the awakened
// boss leaves one. Its owner breeds it with a creature of their own and chooses which ultra skill the egg may get.

/** How many eggs one echo can be used for. */
export const EGGS_PER_ECHO = 3;

const NO_SUCH_ECHO = "That echo is not yours, or it has no eggs left.";

/** Gives the player an echo when the fight they just won was against the awakened boss. */
export async function echoForWin(ctx: MutationCtx, player: Pick<Doc<"players">, "_id">, fight: Doc<"encounters">): Promise<void> {
  if (fight.kind !== "boss" || !(await isAwakened(fight.encounterRef))) return;
  // They can read what it carries from now on, before they choose.
  await discover(ctx, player, ultraClass().skills.map(({ id }) => ({ skillId: id, ex: false })));
  await ctx.db.insert("echoes", { ownerId: player._id, encounterId: fight._id, eggsLeft: EGGS_PER_ECHO });
}

/** The player's echoes that still have an egg left, the oldest first. */
export async function echoesOf(ctx: Pick<QueryCtx, "db">, playerId: Id<"players">): Promise<Doc<"echoes">[]> {
  const rows = await ctx.db
    .query("echoes")
    .withIndex("by_owner", (q) => q.eq("ownerId", playerId))
    .collect();
  return rows.filter(({ eggsLeft }) => eggsLeft > 0);
}

/** The ultra skill for a part. Each part has one. */
export const ultraOn = (part: BodyPart): CreatureSkill => ultraClass().skills.find((skill) => skill.part === part)!;

/** One echo of this player. One that is somebody else's and one that is used up get the same answer. */
export async function readEcho(ctx: Pick<QueryCtx, "db">, player: Pick<Doc<"players">, "_id">, echoId: Id<"echoes">): Promise<Doc<"echoes">> {
  const echo = await ctx.db.get(echoId);
  if (!echo || echo.ownerId !== player._id || echo.eggsLeft <= 0) throw new ConvexError(NO_SUCH_ECHO);
  return echo;
}
