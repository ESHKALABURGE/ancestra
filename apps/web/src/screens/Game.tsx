import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  PageFrame,
  PixelIcon,
  playUiClick,
  resolveMusicZoneForRegion,
  useGlobalAudioWiring,
  useZoneMusic,
  type NotificationView,
  type PlaceId,
  type RegionMusicZoneId,
} from "../ui-kit";
import { CoreScreenStyles } from "./coreScreenStyles";
import { CreatePlayerScreen, type Starter } from "./CreatePlayerScreen";
import { EndedFights } from "./EndedFights";
import { FeedScreen } from "./FeedScreen";
import { readNotifications } from "./keptIds";
import { destinationForNotification, notificationsFromFeed } from "./notifications";
import { NotificationsScreen } from "./NotificationsScreen";
import { NotificationsScreenStyles } from "./notificationsScreenStyles";
import { NEWS, seenNews } from "./patchNotes";
import { ProfileScreen } from "./ProfileScreen";
import { PvpScreen } from "./PvpScreen";
import { SignInScreen } from "./SignInScreen";
import { StarterScreen } from "./StarterScreen";
import { TasksScreen } from "./TasksScreen";
import { TeamScreen } from "./TeamScreen";
import { useOnlineSignal } from "./useOnlineSignal";
import { useTimeLeft } from "./useTimeLeft";
import { WhatsNewOnce } from "./WhatsNew";
import { WorldScreen } from "./WorldScreen";

const SCREENS: Record<string, ReactNode> = {
  tasks: <TasksScreen />,
  feed: <FeedScreen />,
  world: <WorldScreen />,
  team: <TeamScreen />,
  pvp: <PvpScreen />,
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
  me: { energy: number; resetInMs?: number; displayName: string };
  notifications?: readonly NotificationView[];
  notificationsOpen: boolean;
  /** Where the player is in the world, for the painting behind the page. */
  place?: PlaceId;
  /** Optional current timestamp in milliseconds for relative notification ages. */
  now?: number;
  /** Whether the news may open by itself: nothing is going on that it could interrupt. */
  quiet?: boolean;
  onNavigate: (id: string) => void;
  onOpenNotifications: () => void;
  onCloseNotifications: () => void;
  onSelectNotification: (item: NotificationView) => void;
  onMarkAllRead: () => void;
}

/** Signed-in shell wiring the header bell, NotificationsDrawer and full NotificationsScreen to live server notices. */
export function GameShellView({
  screen,
  me,
  notifications,
  notificationsOpen,
  place,
  now,
  quiet = false,
  onNavigate,
  onOpenNotifications,
  onCloseNotifications,
  onSelectNotification,
  onMarkAllRead,
}: GameShellViewProps) {
  const unreadCount = countUnread(notifications);
  const activeView =
    SCREENS[screen] ??
    (screen === "profile" ? (
      <ProfileScreen onBack={() => onNavigate(DEFAULT_DESTINATION)} />
    ) : screen === "notifications" ? (
      <NotificationsScreen
        items={notifications}
        now={now}
        onSelect={onSelectNotification}
        onMarkAllRead={onMarkAllRead}
        onOpenFeed={() => onNavigate("feed")}
        onBack={() => onNavigate(DEFAULT_DESTINATION)}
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
      place={place}
      status={{
        energy: me.energy,
        resetInMs: me.resetInMs,
        displayName: me.displayName,
        unreadCount: unreadCount > 0 ? unreadCount : undefined,
      }}
    >
      <CoreScreenStyles />
      <NotificationsScreenStyles />
      <EndedFights />
      <WhatsNewOnce quiet={quiet} />
      {activeView}
      <NotificationsDrawer
        open={notificationsOpen}
        onClose={onCloseNotifications}
        className="anc-notifs--drawer"
        items={notifications}
        now={now}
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
  const [now, setNow] = useState(() => Date.now());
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

  useEffect(() => {
    if (!notificationsOpen && screen !== "notifications") return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [notificationsOpen, screen]);

  notePage(!isLoading && !isAuthenticated ? "sign-in" : starter ? "starter" : me === null ? "new player" : me ? screen : "loading");

  if (!isLoading && !isAuthenticated) return <SignInScreen />;
  if (starter) return <StarterScreen starter={starter} onContinue={() => setStarter(null)} />;
  if (me === null) {
    // Whoever plays for the first time has no older version to compare with.
    const begin = (made: Starter) => {
      seenNews.addMany(NEWS.marks);
      setStarter(made);
    };
    return <CreatePlayerScreen onMade={begin} />;
  }
  if (!me) return <ShrineLoadingScreen />;

  const notifications = notificationsFromFeed(feed, readIds);

  // Fights and matches are played on the World and PvP pages, and their results are read there.
  const quiet = Boolean(here && !here.fight && !here.contest) && screen !== "world" && screen !== "pvp" && !notificationsOpen;

  const handleNavigate = (nextScreen: string) => {
    if (nextScreen === "notifications") {
      if (!notificationsOpen) {
        playUiClick("tab");
      }
      setNow(Date.now());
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
    setNow(Date.now());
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
      place={lastRegionZoneRef.current ?? undefined}
      now={now}
      quiet={quiet}
      onNavigate={handleNavigate}
      onOpenNotifications={handleToggleNotifications}
      onCloseNotifications={handleCloseNotifications}
      onSelectNotification={handleSelectNotification}
      onMarkAllRead={handleMarkAllRead}
    />
  );
}
