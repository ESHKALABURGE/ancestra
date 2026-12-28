import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { saveErrorsWith } from "./errors/crash";
import { Game } from "./screens/Game";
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
let client: ConvexReactClient | undefined;
function Connected({ url }: { url: string }) {
  if (!client) {
    const server = (client = new ConvexReactClient(url));
    saveErrorsWith((error) => server.mutation(api.errors.save, error));
  }
  return (
    <ConvexAuthProvider client={client} api={authApi}>
      <Game />
    </ConvexAuthProvider>
  );
}
