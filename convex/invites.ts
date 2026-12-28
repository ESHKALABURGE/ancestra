import { ConvexError } from "convex/values";

// Who may join (card #529). There is one shared code, in the server's private setting INVITE_CODE (convex/README.md).
// This repo is public, so the code itself is never written here. It is asked for when somebody makes their player:
// a login without a player can see and change nothing.

/** On a test server or a laptop: everybody may join, and no code is asked for. */
const EVERYONE = "everyone";
/** A shorter code could be guessed by trying, so it counts as none. */
export const SHORTEST_INVITE_CODE = 12;

/** Whether new players can join: with the code, without one, or not at all. A missing setting means not at all. */
export type Joining = "code" | "everyone" | "closed";
const invite = () => (process.env.INVITE_CODE ?? "").trim();
export function joining(): Joining {
  if (invite() === EVERYONE) return "everyone";
  return invite().length >= SHORTEST_INVITE_CODE ? "code" : "closed";
}

/** Refuses somebody who may not join. */
export function checkMayJoin(code: string | undefined) {
  const how = joining();
  if (how === "closed") throw new ConvexError("New players cannot join right now.");
  if (how === "code" && code?.trim() !== invite()) throw new ConvexError("That invite code is not right.");
}
