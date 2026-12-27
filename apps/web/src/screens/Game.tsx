import { useConvexAuth, useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { AppShell, Card, DEFAULT_DESTINATION, PageFrame } from "../ui-kit";
import { CreatePlayerScreen } from "./CreatePlayerScreen";
import { FeedScreen } from "./FeedScreen";
import { ProfileScreen } from "./ProfileScreen";
import { PvpScreen } from "./PvpScreen";
import { SignInScreen } from "./SignInScreen";
import { TasksScreen } from "./TasksScreen";
import { TeamScreen } from "./TeamScreen";
import { WorldScreen } from "./WorldScreen";

const SCREENS: Record<string, ReactNode> = {
  tasks: <TasksScreen />,
  feed: <FeedScreen />,
  world: <WorldScreen />,
  team: <TeamScreen />,
  pvp: <PvpScreen />,
  profile: <ProfileScreen />,
};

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
      {SCREENS[screen] ?? <Card>This screen is not built yet.</Card>}
    </AppShell>
  );
}
