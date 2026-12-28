import { useConvexAuth, useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { notePage } from "../errors/crash";
import {
  AppShell,
  Button,
  Card,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  DEFAULT_DESTINATION,
  PageFrame,
  PixelIcon,
  playUiClick,
  useGlobalAudioWiring,
} from "../ui-kit";
import { CoreScreenStyles } from "./coreScreenStyles";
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

/** Sunlit Daylight Shrine loading sanctuary shown while session or player state arrives. */
export function ShrineLoadingScreen() {
  return (
    <PageFrame title="Ancestra" focusMode>
      <CoreScreenStyles />
      <div className="anc-core-loader-wrap">
        <Card tone="highlight" className="anc-core-loader">
          <div className="anc-core-loader__banner">
            <PixelIcon name="region" scale={1} />
            <span>DAYLIGHT SHRINE</span>
            <PixelIcon name="sparkle" scale={1} />
          </div>
          <div className="anc-core-loader__body">
            <div className="anc-core-loader__stage">
              <div className="anc-core-loader__pedestal" aria-hidden="true" />
              <CreatureSprite
                classId="emberoth"
                parts={DEFAULT_CLASS_PARTS.emberoth}
                scale={2}
                animate="idle"
                label="Shrine guardian awaiting your return"
                className="anc-core-loader__sprite"
              />
            </div>
            <h2 className="anc-core-loader__heading">Opening the Sunlit Shrine</h2>
            <p className="anc-core-loader__status" role="status" aria-live="polite">
              <span>Loading…</span>
              <span className="anc-core-loader__dots" aria-hidden="true">
                <span className="anc-core-loader__dot" />
                <span className="anc-core-loader__dot" />
                <span className="anc-core-loader__dot" />
              </span>
            </p>
            <p className="anc-core-loader__hint">Gathering your quests, daily energy, and companions.</p>
          </div>
        </Card>
      </div>
    </PageFrame>
  );
}

/** Picks the right screen: sign in, make a player, or play. */
export function Game({ initialScreen = DEFAULT_DESTINATION }: { initialScreen?: string } = {}) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [screen, setScreen] = useState(initialScreen);
  const [starter, setStarter] = useState<Starter | null>(null);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");
  useOnlineSignal(isAuthenticated && Boolean(me));
  useGlobalAudioWiring();

  const handleNavigate = (nextScreen: string) => {
    if (nextScreen !== screen) {
      playUiClick("tab");
    }
    setScreen(nextScreen);
  };

  notePage(!isLoading && !isAuthenticated ? "sign-in" : starter ? "starter" : me === null ? "new player" : me ? screen : "loading");

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (starter) return <StarterScreen starter={starter} onContinue={() => setStarter(null)} />;
  if (me === null) return <CreatePlayerScreen onMade={setStarter} />;
  if (!me) return <ShrineLoadingScreen />;

  const activeView =
    SCREENS[screen] ??
    (screen === "notifications" ? (
      <Card tone="parchment" className="anc-core-notice-card">
        <div className="anc-core-notice-card__head">
          <span className="anc-core-notice-card__medallion" aria-hidden="true">
            <PixelIcon name="bell" scale={2} />
          </span>
          <div>
            <h2 className="anc-core-notice-card__title">Shrine Bell &amp; Notices</h2>
            <p className="anc-core-notice-card__copy">
              Objections and replies from your fellow travelers will ring here once honesty notices open. Meanwhile, every deed appears live in the Adventure Chronicle.
            </p>
          </div>
        </div>
        <div className="anc-core-notice-card__actions">
          <Button variant="primary" onClick={() => handleNavigate("feed")}>
            Open Adventure Chronicle
          </Button>
          <Button variant="secondary" onClick={() => handleNavigate("tasks")}>
            Back to Quest Board
          </Button>
        </div>
      </Card>
    ) : (
      <Card tone="stone" className="anc-core-notice-card">
        <p className="anc-core-notice-card__copy">This screen is not built yet.</p>
        <div className="anc-core-notice-card__actions">
          <Button variant="primary" onClick={() => handleNavigate(DEFAULT_DESTINATION)}>
            Return to Tasks
          </Button>
        </div>
      </Card>
    ));

  return (
    <AppShell
      activeId={screen}
      onNavigate={handleNavigate}
      fullBleed={screen === "world"}
      status={{ energy: me.energy, totalLevel: me.totalLevel, displayName: me.displayName }}
    >
      <CoreScreenStyles />
      <EndedFights />
      {activeView}
    </AppShell>
  );
}
