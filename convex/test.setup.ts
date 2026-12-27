/// <reference types="vite/client" />
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { convexTest } from "convex-test";
import { api } from "./_generated/api";
import schema from "./schema";

/** An empty test database with the login service in it. */
export function emptyGame() {
  const t = convexTest(schema, import.meta.glob("./**/*.ts"));
  registerCore(t);
  registerPassword(t);
  registerUsername(t);
  return t;
}

/** Signs someone up for real and returns a caller signed in as them. */
export async function signUp(t: ReturnType<typeof emptyGame>, username: string) {
  const result = await t.mutation(api.auth.signUpWithUsernamePassword, { username, password: PASSWORD });
  if (result.status !== "complete") throw new Error(result.userError.error);
  return t.withIdentity(sessionIdentity(result.tokens));
}
export const PASSWORD = "only-for-automatic-tests";

/** Signs someone up and makes their player. Their day resets at 03:00 in Manila unless you say otherwise. */
export async function newPlayer(t: ReturnType<typeof emptyGame>, username: string, resetTime = "03:00") {
  const person = await signUp(t, username);
  await person.mutation(api.players.create, { displayName: username, resetTime, timeZone: "Asia/Manila" });
  return person;
}
