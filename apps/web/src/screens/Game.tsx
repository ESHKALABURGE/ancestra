import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { api } from "../../../../convex/_generated/api";
import { notePage, notePlayer } from "../errors/crash";
import { noteTabs } from "../errors/steps";
import { newVersionMayOpen, updateOnTheWay } from "../loading/newVersion";
import { fetchAhead, page, picturesAhead, picturesDone } from "../loading/page";
import {
  AppShell,
  Button,
  countUnread,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  DEFAULT_DESTINATION,
  FacesProvider,
  HOME_DESTINATION,
  Loading,
  NotificationsDrawer,
  PageFrame,
  picture,
  playUiClick,
  resolveSkillCardVisual,
  resolveMusicZoneForRegion,
  useGlobalAudioWiring,
  useZoneMusic,
  type NotificationView,
  type PlaceId,
  type RegionMusicZoneId,
} from "../ui-kit";
import { useBrowserBack } from "./browserBack";
import { ChallengeCall } from "./ChallengeCall";
import { CoreScreenStyles } from "./coreScreenStyles";
import type { Starter } from "./CreatePlayerScreen";
import type { OwnCreature } from "./CreatureLook";
import { useDayLight } from "./dayLight";
import { EndedFights } from "./EndedFights";
import { HomeScreen } from "./HomeScreen";
import { readNotifications } from "./keptIds";
import { ObjectionCall } from "./ObjectionCall";
import { destinationForNotification, notificationsFromChallenges, notificationsFromObjections } from "./notifications";
import { NotificationsScreen } from "./NotificationsScreen";
import { NEWS, seenNews } from "./patchNotes";
import type { ProgressTab } from "./ProgressScreen";
import type { PvpPage } from "./PvpPages";
import { ReportButton } from "./ReportButton";
import { OpenMap, type MapPlace } from "./livesOn";
import { heardServerTimeOnce, serverNow, useServerNow } from "./serverTime";
import { teamIn } from "./teamChoice";
import { useOnlineSignal } from "./useOnlineSignal";
import { useTimeLeft } from "./useTimeLeft";
import { WhatsNewOnce } from "./WhatsNew";

// Each page is a piece of code of its own, so the first page does not wait for all of them.
const SCREENS = {
  world: page<{ onTasks?: () => void }>(() => import("./WorldScreen").then((code) => code.WorldScreen)),
  tasks: page(() => import("./TasksScreen").then((code) => code.TasksScreen)),
  team: page(() => import("./TeamScreen").then((code) => code.TeamScreen)),
  pvp: page<{ startOn?: PvpPage }>(() => import("./PvpScreen").then((code) => code.PvpScreen)),
  feed: page<{ onProgress?: () => void }>(() => import("./FeedScreen").then((code) => code.FeedScreen)),
  profile: page<{ onProgress?: () => void }>(() => import("./ProfileScreen").then((code) => code.ProfileScreen)),
  progress: page<{ startOn?: ProgressTab; onBack: () => void }>(() => import("./ProgressScreen").then((code) => code.ProgressScreen)),
};
export const SignInScreen = page(() => import("./SignInScreen").then((code) => code.SignInScreen), ShrineLoadingScreen);
const CreatePlayerScreen = page(() => import("./CreatePlayerScreen").then((code) => code.CreatePlayerScreen), ShrineLoadingScreen);
const StarterScreen = page(() => import("./StarterScreen").then((code) => code.StarterScreen), ShrineLoadingScreen);

// Nothing can be celebrated in the first moments, so this comes after everything Home shows.
const Celebrations = page(() => import("./moments/Celebrations").then((code) => code.Celebrations), () => null);

/** The pages somebody who plays can open, the likely next one first. A fight is played on the World page. */
const NEXT_PAGES = Object.values(SCREENS);
/** Every page there is. A test that draws the whole game waits for this first. */
export const loadEveryPage = () => Promise.all([...NEXT_PAGES, Celebrations, SignInScreen, CreatePlayerScreen, StarterScreen].map((one) => one.load()));

/** Everybody's progress is a page of its own, opened from the Feed or from Profile. In the menu it belongs to the Feed. */
const PROGRESS = "progress";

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

/** Where the browser finds the painting of every card these creatures have, and of the plain attack. */
const cardPictures = (creatures: readonly OwnCreature[]) =>
  [
    ...new Set([
      ...creatures.flatMap(({ parts }) =>
        parts.flatMap(({ skillId, part, skill }) => (skill ? [resolveSkillCardVisual({ ...skill, skillId, part, name: skill.name }, skill.classId ?? "").artUrl] : [])),
      ),
      resolveSkillCardVisual({ skillId: "plain-attack" }, "").artUrl,
    ]),
  ]
    .filter((address) => typeof address === "string")
    .map(picture);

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
  /** The page of PvP to open on. */
  pvpPage?: PvpPage;
  pvpVisit?: number;
  /** The map the world opens on, when a card asked where its skill lives. */
  mapAt?: MapPlace;
  me: { energy: number; energyEndsToday?: number; resetInMs?: number; displayName: string };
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
  /** In a fight, a draft or a match: nothing may open over it, because its clock goes on. */
  busy?: boolean;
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
  pvpPage,
  pvpVisit,
  mapAt,
  me,
  notifications,
  notificationsOpen,
  place,
  placeName,
  now,
  quiet = false,
  busy = false,
  onNavigate,
  onOpenNotifications,
  onCloseNotifications,
  onSelectNotification,
  onMarkAllRead,
}: GameShellViewProps) {
  const unreadCount = countUnread(notifications);
  // Two presses away on every page. A fight on a phone hides the bell, and there it is under what happened (FightLog).
  const report = <ReportButton />;
  const Screen = Object.hasOwn(SCREENS, screen) ? (SCREENS[screen as keyof typeof SCREENS] as ComponentType<object>) : null;
  const activeView = screen === "feed" ? (
    <SCREENS.feed onProgress={() => onNavigate(PROGRESS)} />
  ) : screen === "profile" ? (
    <SCREENS.profile onProgress={() => onNavigate(PROGRESS)} />
  ) : screen === "world" ? (
    <SCREENS.world onTasks={() => onNavigate("tasks")} {...(mapAt && { initialOverlay: "atlas", initialAtlasRegionId: mapAt.regionId, initialAtlasLook: mapAt.map })} />
  ) : screen === "pvp" ? (
    <SCREENS.pvp key={pvpVisit} startOn={pvpPage} />
  ) : screen === PROGRESS ? (
    <SCREENS.progress startOn={cameFrom === "feed" ? "family" : "me"} onBack={() => onNavigate(cameFrom)} />
  ) : Screen ? (
    <Screen key={screen} />
  ) : screen === HOME_DESTINATION ? (
    <HomeScreen onOpen={onNavigate} />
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
      <p>There is nothing here.</p>
      <Button variant="primary" onClick={() => onNavigate(DEFAULT_DESTINATION)}>
        Return to Tasks
      </Button>
    </section>
  );

  return (
    <AppShell
      activeId={screen === PROGRESS ? "feed" : screen}
      onNavigate={onNavigate}
      onOpenNotifications={onOpenNotifications}
      notificationsOpen={notificationsOpen}
      title={screen === HOME_DESTINATION ? (placeName ?? "Home") : screen === PROGRESS ? <span className="anc-pg-title">Progress</span> : screen === "notifications" ? <span className="anc-pg-title">Notifications</span> : undefined}
      fullBleed={screen === "world" || screen === HOME_DESTINATION}
      place={place}
      status={{
        energy: me.energy,
        energyEndsToday: me.energyEndsToday,
        resetInMs: me.resetInMs,
        displayName: me.displayName,
        unreadCount: unreadCount > 0 ? unreadCount : undefined,
      }}
    >
      <CoreScreenStyles />
      {!busy && <EndedFights />}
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
  const [pvpPage, setPvpPage] = useState<PvpPage>();
  /** Goes up when PvP has to open on `pvpPage` again, although it is open already. */
  const [pvpVisit, setPvpVisit] = useState(0);
  const [mapAt, setMapAt] = useState<MapPlace>();
  const [notificationsOpen, setNotificationsOpen] = useState(initialNotificationsOpen);
  const [starter, setStarter] = useState<Starter | null>(null);
  useBrowserBack(screen, (before) => {
    setNotificationsOpen(false);
    setMapAt(undefined);
    setScreen(before);
  });
  const me = useQuery(api.players.me, isAuthenticated ? {} : "skip");
  const faces = useQuery(api.faces.all, isAuthenticated && Boolean(me) ? {} : "skip");
  const objections = useQuery(api.objections.forMe, isAuthenticated && Boolean(me) ? {} : "skip");
  const challenges = useQuery(api.challenges.mine, isAuthenticated && Boolean(me) ? {} : "skip");
  const readIds = readNotifications.useIds();
  // The first thing the server says about the time, before anything is drawn with it. Its signals keep it right.
  useLayoutEffect(() => {
    if (me?.now !== undefined) heardServerTimeOnce(me.now);
  }, [me]);
  const now = useServerNow();
  // An offer nobody answers lapses by the clock alone, and then it leaves the bell.
  const offerUntil = (challenges?.incoming ?? challenges?.outgoing)?.answerBy;
  const [, drawAgain] = useState(0);
  useEffect(() => {
    if (!offerUntil) return;
    const timer = setTimeout(() => drawAgain((draws) => draws + 1), Math.max(0, offerUntil - serverNow()) + 50);
    return () => clearTimeout(timer);
  }, [offerUntil]);
  useDayLight(me?.timeZone);
  const resetInMs = useTimeLeft(me?.resetsAt);
  const inLiveGame = isAuthenticated && Boolean(me) && !starter;
  // Asked together with who is playing, and not after that answer: on a slow connection each question after another
  // takes a second. For somebody without a player the server answers with nothing.
  const here = useOptionalWalkHere(isAuthenticated && !starter);
  const startsAtHome = isAuthenticated && !starter && screen === HOME_DESTINATION;
  const creatures = useQuery(api.creatures.list, startsAtHome ? {} : "skip");
  useQuery(api.tasks.list, startsAtHome ? {} : "skip");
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

  // Between two fights is a fine moment for a new version of the site. In one it never is.
  const calm = isAuthenticated && !starter && Boolean(here && !here.fight && !here.contest);
  const calmNow = useRef({ calm, screen });
  calmNow.current = { calm, screen };
  useEffect(() => newVersionMayOpen({ calm: () => calmNow.current.calm, page: () => calmNow.current.screen }), []);

  // Somebody who is signed in starts on Home, so everything else can come after it.
  const [homeIsDone, setHomeIsDone] = useState(false);
  useEffect(() => {
    if (!inLiveGame) return;
    void picturesDone().then(() => setHomeIsDone(true));
    void fetchAhead(NEXT_PAGES);
  }, [inLiveGame]);
  // And the cards of the team last: the first fight and the Team page show them all at once.
  const cards = inLiveGame && creatures ? cardPictures(teamIn(creatures)).join(" ") : "";
  useEffect(() => {
    if (cards) void fetchAhead(NEXT_PAGES).then(() => picturesAhead(cards.split(" ")));
  }, [cards]);
  const isNew = me === null;
  useEffect(() => {
    if (!isLoading && !isAuthenticated) void fetchAhead([CreatePlayerScreen]);
    if (isNew) void fetchAhead([StarterScreen]);
  }, [isLoading, isAuthenticated, isNew]);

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

  const happened = notificationsFromObjections(objections ?? undefined, readIds);
  const notifications = happened && [...notificationsFromChallenges(challenges, now, readIds), ...happened];

  // Fights and matches are played on the World and PvP pages, and their results are read there.
  const quiet = Boolean(here && !here.fight && !here.contest) && screen !== "world" && screen !== "pvp" && !notificationsOpen;

  const handleNavigate = (nextScreen: string, pvpOn?: PvpPage) => {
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
    if (nextScreen !== screen && updateOnTheWay(nextScreen)) return;
    if (nextScreen === PROGRESS) setCameFrom(screen);
    setPvpPage(pvpOn);
    setMapAt(undefined);
    setScreen(nextScreen);
  };

  const handleOpenMap = (place: MapPlace) => {
    handleNavigate("world");
    setMapAt(place);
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
    if (item.kind === "challenge") {
      setPvpPage("challenges");
      setPvpVisit((visit) => visit + 1);
    }
    setScreen(destinationForNotification(item));
  };

  const handleMarkAllRead = () => {
    if (!notifications) return;
    playUiClick("soft");
    readNotifications.addMany(notifications.map((item) => item.id));
  };

  return (
    <FacesProvider people={faces}>
      <OpenMap value={handleOpenMap}>
        <GameShellView
          screen={screen}
          cameFrom={cameFrom}
          pvpPage={pvpPage}
          pvpVisit={pvpVisit}
          mapAt={mapAt}
          me={{ ...me, resetInMs }}
          notifications={notifications}
          notificationsOpen={notificationsOpen}
          place={lastRegionZoneRef.current ?? undefined}
          placeName={here?.regionLabel}
          now={now}
          quiet={quiet}
          busy={Boolean(here?.fight || here?.contest)}
          onNavigate={(to) => handleNavigate(to)}
          onOpenNotifications={handleToggleNotifications}
          onCloseNotifications={handleCloseNotifications}
          onSelectNotification={handleSelectNotification}
          onMarkAllRead={handleMarkAllRead}
        />
        {/* Next to the frame, so nothing that opens on a page covers it. */}
        {(homeIsDone || screen !== HOME_DESTINATION) && <Celebrations player={me.displayName} onPvp={screen === "pvp"} />}
        <ChallengeCall quiet={screen === "pvp"} fighting={Boolean(here?.fight)} onView={(page) => handleNavigate("pvp", page)} otherwise={
          <ObjectionCall
            items={happened}
            wait={Boolean(here?.fight || here?.contest) || notificationsOpen}
            onOpen={(news) => (news.length === 1 ? handleSelectNotification(news[0]!) : handleNavigate("notifications"))}
          />
        } />
      </OpenMap>
    </FacesProvider>
  );
}
