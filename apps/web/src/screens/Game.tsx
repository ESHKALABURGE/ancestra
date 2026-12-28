import { useConvexAuth, useQuery } from "convex/react";
import { useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { notePage } from "../errors/crash";
import {
  AppShell,
  Button,
  Card,
  countUnread,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  DEFAULT_DESTINATION,
  NotificationsDrawer,
  NotificationsPane,
  PageFrame,
  PixelIcon,
  playUiClick,
  resolveMusicZoneForRegion,
  useGlobalAudioWiring,
  useZoneMusic,
  type NotificationView,
  type RegionMusicZoneId,
} from "../ui-kit";
import { CoreScreenStyles } from "./coreScreenStyles";
import { CreatePlayerScreen, type Starter } from "./CreatePlayerScreen";
import { EndedFights } from "./EndedFights";
import { FeedScreen } from "./FeedScreen";
import { readNotifications } from "./keptIds";
import { destinationForNotification, notificationsFromFeed } from "./notifications";
import { ProfileScreen } from "./ProfileScreen";
import { PvpScreen } from "./PvpScreen";
import { SignInScreen } from "./SignInScreen";
import { StarterScreen } from "./StarterScreen";
import { TasksScreen } from "./TasksScreen";
import { TeamScreen } from "./TeamScreen";
import { useOnlineSignal } from "./useOnlineSignal";
import { useTimeLeft } from "./useTimeLeft";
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

/** Reads the player's current world location safely so non-world tabs keep the active region soundtrack. */
function useOptionalWalkHere(active: boolean) {
  try {
    return useQuery(api.walk.here, active ? {} : "skip");
  } catch {
    return undefined;
  }
}

export interface GameShellViewProps {
  screen: string;
  me: { energy: number; resetInMs?: number; totalLevel: number; displayName: string };
  notifications?: readonly NotificationView[];
  notificationsOpen: boolean;
  onNavigate: (id: string) => void;
  onOpenNotifications: () => void;
  onCloseNotifications: () => void;
  onSelectNotification: (item: NotificationView) => void;
  onMarkAllRead: () => void;
}

/** Signed-in shell wiring the header bell, NotificationsDrawer and full NotificationsPane to live server notices. */
export function GameShellView({
  screen,
  me,
  notifications,
  notificationsOpen,
  onNavigate,
  onOpenNotifications,
  onCloseNotifications,
  onSelectNotification,
  onMarkAllRead,
}: GameShellViewProps) {
  const unreadCount = countUnread(notifications);
  const activeView =
    SCREENS[screen] ??
    (screen === "notifications" ? (
      <NotificationsPane
        title="Shrine Bell & Notices"
        items={notifications}
        onSelect={onSelectNotification}
        onMarkAllRead={onMarkAllRead}
      />
    ) : (
      <Card tone="stone" className="anc-core-notice-card">
        <p className="anc-core-notice-card__copy">This screen is not built yet.</p>
        <div className="anc-core-notice-card__actions">
          <Button variant="primary" onClick={() => onNavigate(DEFAULT_DESTINATION)}>
            Return to Tasks
          </Button>
        </div>
      </Card>
    ));

  return (
    <AppShell
      activeId={screen}
      onNavigate={onNavigate}
      onOpenNotifications={onOpenNotifications}
      notificationsOpen={notificationsOpen}
      fullBleed={screen === "world"}
      status={{
        energy: me.energy,
        resetInMs: me.resetInMs,
        totalLevel: me.totalLevel,
        displayName: me.displayName,
        unreadCount: unreadCount > 0 ? unreadCount : undefined,
      }}
    >
      <CoreScreenStyles />
      <EndedFights />
      {activeView}
      <NotificationsDrawer
        open={notificationsOpen}
        onClose={onCloseNotifications}
        items={notifications}
        onSelect={onSelectNotification}
        onMarkAllRead={onMarkAllRead}
      />
    </AppShell>
  );
}

/** Picks the right screen: sign in, make a player, or play. */
export function Game({
  initialScreen = DEFAULT_DESTINATION,
  initialNotificationsOpen = false,
}: { initialScreen?: string; initialNotificationsOpen?: boolean } = {}) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [screen, setScreen] = useState(initialScreen);
  const [notificationsOpen, setNotificationsOpen] = useState(initialNotificationsOpen);
  const [starter, setStarter] = useState<Starter | null>(null);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");
  const feed = useQuery(api.feed.latest, isAuthenticated && Boolean(me) ? {} : "skip");
  const readIds = readNotifications.useIds();
  const resetInMs = useTimeLeft(me?.resetsAt);
  const inLiveGame = isAuthenticated && Boolean(me) && !starter;
  const here = useOptionalWalkHere(inLiveGame);
  const lastRegionZoneRef = useRef<RegionMusicZoneId | null>(null);

  if (inLiveGame && here) {
    const regionIdMaybe = "regionId" in here && typeof here.regionId === "string" ? here.regionId : undefined;
    lastRegionZoneRef.current = resolveMusicZoneForRegion({
      regionId: regionIdMaybe,
      regionLabel: here.regionLabel,
      regionCell: here.position.region,
    });
  } else if (!isAuthenticated && !isLoading) {
    lastRegionZoneRef.current = null;
  }

  useZoneMusic(inLiveGame ? (lastRegionZoneRef.current ?? (here === null ? "wakeshore" : null)) : null);
  useOnlineSignal(isAuthenticated && Boolean(me));
  useGlobalAudioWiring();

  notePage(!isLoading && !isAuthenticated ? "sign-in" : starter ? "starter" : me === null ? "new player" : me ? screen : "loading");

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (starter) return <StarterScreen starter={starter} onContinue={() => setStarter(null)} />;
  if (me === null) return <CreatePlayerScreen onMade={setStarter} />;
  if (!me) return <ShrineLoadingScreen />;

  const notifications = notificationsFromFeed(feed, readIds);

  const handleNavigate = (nextScreen: string) => {
    if (nextScreen === "notifications") {
      if (!notificationsOpen) {
        playUiClick("tab");
      }
      setNotificationsOpen(true);
      return;
    }
    if (nextScreen !== screen) {
      playUiClick("tab");
    }
    setNotificationsOpen(false);
    setScreen(nextScreen);
  };

  const handleToggleNotifications = () => {
    playUiClick(notificationsOpen ? "back" : "tab");
    setNotificationsOpen((was) => !was);
  };

  const handleCloseNotifications = () => {
    if (notificationsOpen) {
      playUiClick("back");
    }
    setNotificationsOpen(false);
  };

  const handleSelectNotification = (item: NotificationView) => {
    playUiClick("tab");
    readNotifications.add(item.id);
    setNotificationsOpen(false);
    setScreen(destinationForNotification(item));
  };

  const handleMarkAllRead = () => {
    if (!notifications) return;
    playUiClick("soft");
    readNotifications.addMany(notifications.map((item) => item.id));
  };

  return (
    <GameShellView
      screen={screen}
      me={{ ...me, resetInMs }}
      notifications={notifications}
      notificationsOpen={notificationsOpen}
      onNavigate={handleNavigate}
      onOpenNotifications={handleToggleNotifications}
      onCloseNotifications={handleCloseNotifications}
      onSelectNotification={handleSelectNotification}
      onMarkAllRead={handleMarkAllRead}
    />
  );
}
