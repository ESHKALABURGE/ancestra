import { useConvexAuth, useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { AppShell, Card, DEFAULT_DESTINATION, PageFrame } from "../ui-kit";
import { CreatePlayerScreen, type Starter } from "./CreatePlayerScreen";
import { EndedFights } from "./EndedFights";
import { FeedScreen } from "./FeedScreen";
import { ProfileScreen } from "./ProfileScreen";
import { PvpScreen } from "./PvpScreen";
import { SignInScreen } from "./SignInScreen";
import { StarterScreen } from "./StarterScreen";
import { TasksScreen } from "./TasksScreen";
import { TeamScreen } from "./TeamScreen";
import { useOnlineSignal } from "./useOnlineSignal";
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
  const [starter, setStarter] = useState<Starter | null>(null);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");
  useOnlineSignal(isAuthenticated && Boolean(me));

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (starter) return <StarterScreen starter={starter} onContinue={() => setStarter(null)} />;
  if (me === null) return <CreatePlayerScreen onMade={setStarter} />;
  if (!me) return <PageFrame title="Ancestra">Loading…</PageFrame>;

  return (
    <AppShell activeId={screen} onNavigate={setScreen} status={{ energy: me.energy, totalLevel: me.totalLevel, displayName: me.displayName }}>
      <EndedFights />
      {SCREENS[screen] ?? <Card>This screen is not built yet.</Card>}
    </AppShell>
  );
}
