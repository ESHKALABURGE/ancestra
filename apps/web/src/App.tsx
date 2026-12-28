import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { api } from "../../../convex/_generated/api";
import { saveErrorsWith } from "./errors/crash";
import { noteCall } from "./errors/steps";
import { ConnectionSign } from "./loading/ConnectionSign";
import { pageBeforeUpdate } from "./loading/newVersion";
import { Game, SignInScreen } from "./screens/Game";
import { Card, PageFrame, ThemeStyles } from "./ui-kit";

const url: string | undefined = import.meta.env.VITE_CONVEX_URL;

// Real screens live in ./screens; Jasper decides how they look (D-48).
export function App({ databaseUrl = url }: { databaseUrl?: string }) {
  return (
    <>
      <ThemeStyles />
      {databaseUrl ? (
        <Connected url={databaseUrl} />
      ) : (
        <PageFrame title="Ancestra">
          <Card title="Not connected">This copy of the app has no database address (VITE_CONVEX_URL).</Card>
        </PageFrame>
      )}
    </>
  );
}

const authApi = {
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  isAuthenticated: api.auth.isAuthenticated,
};
/** Lets a connection to the server remember the names of the last things the player asked for (errors/steps.ts). */
export function noting(server: ConvexReactClient): ConvexReactClient {
  const mutation = server.mutation.bind(server);
  const action = server.action.bind(server);
  server.mutation = (what, ...given) => noteCall(getFunctionName(what), mutation(what, ...given));
  server.action = (what, ...given) => noteCall(getFunctionName(what), action(what, ...given));
  return server;
}

/** Whether this browser was signed in. Without it the first page is the one to sign in, so its code can come at once. */
function wasSignedIn(): boolean {
  try {
    return Object.keys(localStorage).some((key) => key.startsWith("__convexAuth"));
  } catch {
    return false;
  }
}

let client: ConvexReactClient | undefined;
let startOn: string | undefined;
function Connected({ url }: { url: string }) {
  if (!client) {
    const server = (client = noting(new ConvexReactClient(url)));
    saveErrorsWith((error) => server.mutation(api.errors.save, error));
    if (!wasSignedIn()) void SignInScreen.load();
    startOn = pageBeforeUpdate() ?? undefined;
  }
  return (
    <ConvexAuthProvider client={client} api={authApi}>
      <Game initialScreen={startOn} />
      <ConnectionSign />
    </ConvexAuthProvider>
  );
}
