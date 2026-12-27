import { convexAuthProvider } from "@convex-dev/auth/server";
import type { AuthConfig } from "convex/server";

// The database signs in people with its own key, so there is no key to keep here or in .env.local.
export default { providers: [convexAuthProvider()] } satisfies AuthConfig;
