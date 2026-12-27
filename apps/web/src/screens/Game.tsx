import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Badge, Button, Card, DEFAULT_DESTINATION, NavBar, PageFrame, PRIMARY_DESTINATIONS } from "../ui-kit";
import { CreatePlayerScreen } from "./CreatePlayerScreen";
import { SignInScreen } from "./SignInScreen";
import { TasksScreen } from "./TasksScreen";

/** Picks the right screen: sign in, make a player, or play. */
export function Game() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  const [screen, setScreen] = useState(DEFAULT_DESTINATION);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (me === null) return <CreatePlayerScreen />;
  if (!me) return <PageFrame title="Ancestra">Loading…</PageFrame>;

  return (
    <PageFrame
      title={PRIMARY_DESTINATIONS.find((d) => d.id === screen)?.label}
      status={
        <>
          <Badge tone="energy">Energy {me.energy}</Badge> <Badge>{me.displayName}</Badge>{" "}
          <Button size="small" variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </>
      }
      nav={<NavBar activeId={screen} onSelect={setScreen} />}
    >
      {screen === "tasks" ? <TasksScreen /> : <Card>This screen is not built yet.</Card>}
    </PageFrame>
  );
}
