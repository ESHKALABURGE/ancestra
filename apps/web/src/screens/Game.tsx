import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { notePage, notePlayer } from "../errors/crash";
import { noteTabs } from "../errors/steps";
import {
  AppShell,
  Button,
  countUnread,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  DEFAULT_DESTINATION,
  HOME_DESTINATION,
  Loading,
  NotificationsDrawer,
  PageFrame,
  playUiClick,
  resolveMusicZoneForRegion,
  useGlobalAudioWiring,
  useZoneMusic,
  type NotificationView,
  type PlaceId,
  type RegionMusicZoneId,
} from "../ui-kit";
import { ChallengeCall } from "./ChallengeCall";
import { CoreScreenStyles } from "./coreScreenStyles";
import { CreatePlayerScreen, type Starter } from "./CreatePlayerScreen";
import { useDayLight } from "./dayLight";
import { EndedFights } from "./EndedFights";
import { FamilyRecords } from "./FamilyRecords";
import { FeedScreen } from "./FeedScreen";
import { HomeScreen } from "./HomeScreen";
import { MomentStage } from "./moments/MomentStage";
import { Champion, Openings } from "./moments/Openings";
import { readNotifications } from "./keptIds";
import { destinationForNotification, notificationsFromFeed } from "./notifications";
import { NotificationsScreen } from "./NotificationsScreen";
import { NEWS, seenNews } from "./patchNotes";
import { ProfileScreen } from "./ProfileScreen";
import { PvpScreen } from "./PvpScreen";
import { ReportButton } from "./ReportButton";
import { heardServerTimeOnce, useServerNow } from "./serverTime";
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
  world: <WorldScreen />,
  team: <TeamScreen />,
  pvp: <PvpScreen />,
};

/** The family records are a page of their own, opened from the Feed or from Profile. In the menu it belongs to the Feed. */
const RECORDS = "records";

/** The first thing seen, until the server knows who is playing: the place itself, with somebody already waiting there. */
export function ShrineLoadingScreen() {
  return (
    <PageFrame title="Ancestra" focusMode>
      <CoreScreenStyles />
      <div className="anc-core-loader">
        <CreatureSprite classId="emberoth" parts={DEFAULT_CLASS_PARTS.emberoth} scale={3} animate="idle" showShadow={false} label="Emberoth" className="anc-core-loader__sprite" />
        <Loading />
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
  /** The page before this one, for a page that leads back. */
  cameFrom?: string;
  me: { energy: number; resetInMs?: number; displayName: string };
  notifications?: readonly NotificationView[];
  notificationsOpen: boolean;
  /** Where the player is in the world, for the painting behind the page. */
  place?: PlaceId;
  /** The name of that place, which heads the first page. */
  placeName?: string;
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
  cameFrom = "feed",
  me,
  notifications,
  notificationsOpen,
  place,
  placeName,
  now,
  quiet = false,
  onNavigate,
  onOpenNotifications,
  onCloseNotifications,
  onSelectNotification,
  onMarkAllRead,
}: GameShellViewProps) {
  const unreadCount = countUnread(notifications);
  // Two presses away on every page. A fight on a phone hides the bell, and there it is under what happened (FightLog).
  const report = <ReportButton />;
  const activeView =
    SCREENS[screen] ??
    (screen === HOME_DESTINATION ? (
      <HomeScreen onOpen={onNavigate} />
    ) : screen === "feed" ? (
      <FeedScreen onRecords={() => onNavigate(RECORDS)} />
    ) : screen === RECORDS ? (
      <FamilyRecords onBack={() => onNavigate(cameFrom)} />
    ) : screen === "profile" ? (
      <ProfileScreen onRecords={() => onNavigate(RECORDS)} />
    ) : screen === "notifications" ? (
      <NotificationsScreen
        items={notifications}
        now={now}
        onSelect={onSelectNotification}
        onMarkAllRead={onMarkAllRead}
      >
        {report}
      </NotificationsScreen>
    ) : (
      <section className="anc-pn anc-note">
        <p>This screen is not built yet.</p>
        <Button variant="primary" onClick={() => onNavigate(DEFAULT_DESTINATION)}>
          Return to Tasks
        </Button>
      </section>
    ));

  return (
    <AppShell
      activeId={screen === RECORDS ? "feed" : screen}
      onNavigate={onNavigate}
      onOpenNotifications={onOpenNotifications}
      notificationsOpen={notificationsOpen}
      title={screen === HOME_DESTINATION ? (placeName ?? "Home") : screen === RECORDS ? "Records" : undefined}
      fullBleed={screen === "world" || screen === HOME_DESTINATION}
      place={place}
      status={{
        energy: me.energy,
        resetInMs: me.resetInMs,
        displayName: me.displayName,
        unreadCount: unreadCount > 0 ? unreadCount : undefined,
      }}
    >
      <CoreScreenStyles />
      <EndedFights />
      <WhatsNewOnce quiet={quiet} />
      {activeView}
      <NotificationsDrawer
        open={notificationsOpen}
        onClose={onCloseNotifications}
        items={notifications}
        now={now}
        onSelect={onSelectNotification}
        onMarkAllRead={onMarkAllRead}
      >
        {report}
      </NotificationsDrawer>
    </AppShell>
  );
}

/** Picks the right screen: sign in, make a player, or play. */
export function Game({
  initialScreen = HOME_DESTINATION,
  initialNotificationsOpen = false,
}: { initialScreen?: string; initialNotificationsOpen?: boolean } = {}) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const [screen, setScreen] = useState(initialScreen);
  const [cameFrom, setCameFrom] = useState("feed");
  const [notificationsOpen, setNotificationsOpen] = useState(initialNotificationsOpen);
  const [starter, setStarter] = useState<Starter | null>(null);
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");
  const feed = useQuery(api.feed.latest, isAuthenticated && Boolean(me) ? {} : "skip");
  const readIds = readNotifications.useIds();
  // The first thing the server says about the time, before anything is drawn with it. Its signals keep it right.
  useLayoutEffect(() => {
    if (me?.now !== undefined) heardServerTimeOnce(me.now);
  }, [me]);
  const now = useServerNow();
  useDayLight(me?.timeZone);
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
  useEffect(noteTabs, []);

  notePage(!isLoading && !isAuthenticated ? "sign-in" : starter ? "starter" : me === null ? "new player" : me ? screen : "loading");
  notePlayer(me?.displayName);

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
      setNotificationsOpen(true);
      return;
    }
    if (nextScreen !== screen) {
      playUiClick("tab");
    }
    setNotificationsOpen(false);
    if (nextScreen === RECORDS) setCameFrom(screen);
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
    <>
      <GameShellView
        screen={screen}
        cameFrom={cameFrom}
        me={{ ...me, resetInMs }}
        notifications={notifications}
        notificationsOpen={notificationsOpen}
        place={lastRegionZoneRef.current ?? undefined}
        placeName={here?.regionLabel}
        now={now}
        quiet={quiet}
        onNavigate={handleNavigate}
        onOpenNotifications={handleToggleNotifications}
        onCloseNotifications={handleCloseNotifications}
        onSelectNotification={handleSelectNotification}
        onMarkAllRead={handleMarkAllRead}
      />
      {/* Next to the frame, so nothing that opens on a page covers it. */}
      <Openings key={me.displayName} player={me.displayName} />
      {screen === "pvp" && <Champion player={me.displayName} />}
      <MomentStage />
      <ChallengeCall quiet={screen === "pvp"} onView={() => handleNavigate("pvp")} />
    </>
  );
}
