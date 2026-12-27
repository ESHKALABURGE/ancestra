import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { AppShell, Card, DEFAULT_DESTINATION, PageFrame } from "../ui-kit";
import { CollectionScreen } from "./CollectionScreen";
import { CreatePlayerScreen } from "./CreatePlayerScreen";
import { ProfileScreen } from "./ProfileScreen";
import { SignInScreen } from "./SignInScreen";
import { TasksScreen } from "./TasksScreen";

/** Picks the right screen: sign in, make a player, or play. */
export function Game() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [screen, setScreen] = useState(DEFAULT_DESTINATION);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (me === null) return <CreatePlayerScreen />;
  if (!me) return <PageFrame title="Ancestra">Loading…</PageFrame>;

  return (
    <AppShell activeId={screen} onNavigate={setScreen} status={{ energy: me.energy, displayName: me.displayName }}>
      {screen === "tasks" ? (
        <TasksScreen />
      ) : screen === "profile" ? (
        <ProfileScreen />
      ) : screen === "team" ? (
        <CollectionScreen />
      ) : (
        <Card>This screen is not built yet.</Card>
      )}
    </AppShell>
  );
}
