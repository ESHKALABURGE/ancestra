import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";
import { SIGNED_IN_DAYS_AT_MOST, SIGNED_IN_DAYS_AWAY } from "./settings";

const DAY_IN_SECONDS = 24 * 60 * 60;

// Sign-in with a username and a password, by Convex Auth (D-53). It keeps the passwords, scrambled, in its own tables.
// Both times also hold for whoever is signed in already, because the service works them out at each visit.
const auth = setupConvexAuth({
  component: components.auth,
  refreshInactivityTimeoutSeconds: SIGNED_IN_DAYS_AWAY * DAY_IN_SECONDS,
  sessionMaxLifetimeSeconds: SIGNED_IN_DAYS_AT_MOST * DAY_IN_SECONDS,
});
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { signUpWithUsernamePassword, signInWithUsernamePassword, changePassword } = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUser });
