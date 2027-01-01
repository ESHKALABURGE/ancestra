import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import {
  Button,
  Card,
  formatCount,
  HowToPlayGuide,
  ProfilePanel,
  SoundToggleButton,
  type DisputedView,
  type ProfileView,
} from "../ui-kit";
import { OwnFace, RemoveFace } from "../photo/OwnFace";
import { LookSwitch } from "./LookSwitch";
import { ProfileScreenStyles } from "./profileScreenStyles";
import { ReportButton } from "./ReportButton";
import { SavedErrors } from "./SavedErrors";
import { SkillPicture } from "./SkillPicture";
import { skillName } from "./skillNames";
import { TestToolsButton } from "./TestTools";
import { WhatsNewButton } from "./WhatsNew";

/** One live skill row from `api.tasks.list`. */
export interface ServerLifeSkill {
  id: LifeSkillId;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number | null;
}

/**
 * Server player shape consumed by `ProfileScreen`.
 * Matches `api.players.me` today and reads optional server fields cleanly as they land
 * (including daily reset time, lifetime captures, or inline disputed fields).
 */
export interface ServerProfilePlayer {
  displayName: string;
  totalLevel: number;
  day?: string;
  energy?: number;
  resetTime?: string;
  timeZone?: string;
  captures?: number;
  disputed?: DisputedView | null;
  disputedPercent?: number | null;
}

export interface BuildProfileViewInput {
  player: ServerProfilePlayer;
  lifeSkills: readonly ServerLifeSkill[];
  isOwn: boolean;
  /**
   * Live server disputed summary from `#504` / PR `#542`
   * (`api.disputed.mine` or `api.disputed.ofPlayer`): `{ percent, disputed, counted, windowDays } | null`,
   * or `undefined` while loading.
   */
  disputed?: DisputedView | null;
  /** Live PvP totals from `api.record.mine` or `api.record.ofPlayer`. */
  record?: { total: { wins: number; losses: number } } | null;
}

/**
 * Resolves the server-supplied disputed summary without calculating percentages in the browser.
 * Prefers the live `#504` / `#542` query result (`api.disputed.mine` / `api.disputed.ofPlayer`),
 * then optional `player.disputed` or `player.disputedPercent`, and stays `undefined` while loading.
 */
export function resolveServerDisputed(
  disputedQuery: DisputedView | null | undefined,
  player?: Pick<ServerProfilePlayer, "disputed" | "disputedPercent">,
): DisputedView | null | undefined {
  if (disputedQuery !== undefined) return disputedQuery;
  if (player?.disputed !== undefined) return player.disputed;
  if (player?.disputedPercent !== undefined) {
    return { percent: player.disputedPercent };
  }
  return undefined;
}

/** Pure adapter turning live Convex query results into `ProfileView`. Never uses `DEMO_PROFILE`. */
export function buildProfileView({
  player,
  lifeSkills,
  isOwn,
  disputed,
  record,
}: BuildProfileViewInput): ProfileView {
  return {
    displayName: player.displayName,
    isOwn,
    levels: {
      totalLevel: player.totalLevel,
      skills: lifeSkills.map((skill) => ({
        id: skill.id,
        name: skillName(skill.id),
        level: skill.level,
        xpIntoLevel: skill.xpIntoLevel,
        xpForNextLevel: skill.xpForNextLevel,
      })),
    },
    disputed: resolveServerDisputed(disputed, player),
    wins: record?.total.wins,
    losses: record?.total.losses,
    captures: player.captures,
    resetTime: player.resetTime,
    timeZone: player.timeZone,
  };
}

export interface ProfileScreenViewProps {
  profile: ProfileView | undefined;
  /** Energy of the player's own profile. Said only when it is owed: everything else about it is in the header. */
  energy?: number;
  /** Only wired when `profile?.isOwn` is true. */
  onSignOut?: () => void;
  /** One more button, while the game is being tried out. */
  testTools?: ReactNode;
  /** Opens everybody's progress. */
  onProgress?: () => void;
  /** The player's own picture, which can be pressed to change it. */
  face?: ReactNode;
  /** Takes that picture away. */
  removeFace?: ReactNode;
}

/** One player's profile, and under it what only that player can do. */
export function ProfileScreenView({ profile, energy, onSignOut, testTools, onProgress, face, removeFace }: ProfileScreenViewProps) {
  return (
    <ProfilePanel profile={profile} picture={(id) => <SkillPicture id={id} />} avatar={face}>
      {profile?.isOwn && (
        <>
          {energy !== undefined && energy < 0 && (
            <p className="anc-profile__owed">You owe {formatCount(-energy)} energy. It comes off what you earn next.</p>
          )}
          <div className="anc-profile__tools">
            <LookSwitch />
            <PhoneTools />
            {onProgress && (
              <Button size="small" onClick={onProgress}>
                Progress
              </Button>
            )}
            <WhatsNewButton />
            {removeFace}
            {testTools}
            <ReportButton />
            {onSignOut && (
              <Button size="small" onClick={onSignOut}>
                Sign out
              </Button>
            )}
          </div>
        </>
      )}
    </ProfilePanel>
  );
}

/** Sound and the guide on a phone, where the top bar has no room for what is rarely needed. Wider screens keep them there. */
export function PhoneTools() {
  const [guideOpen, setGuideOpen] = useState(false);
  return (
    <div className="anc-phone-tools">
      <SoundToggleButton />
      <Button size="small" aria-haspopup="dialog" aria-expanded={guideOpen} onClick={() => setGuideOpen(true)}>
        How to play
      </Button>
      {guideOpen && <HowToPlayGuide open onClose={() => setGuideOpen(false)} />}
    </div>
  );
}

export interface ProfileScreenProps {
  /**
   * When set, loads that player's profile data via `api.disputed.ofPlayer` and `api.record.ofPlayer`
   * instead of the signed-in player's own `api.disputed.mine` and `api.record.mine`.
   */
  playerId?: string;
  /** Optional player summary when viewing another player whose skill rows are supplied by a parent view. */
  player?: ServerProfilePlayer;
  /** Optional skill rows when viewing another player. */
  lifeSkills?: readonly ServerLifeSkill[];
  /** Override whether this is the signed-in player's own profile. Defaults to `!playerId`. Sign out only renders when true. */
  isOwn?: boolean;
  /** Opens everybody's progress. */
  onProgress?: () => void;
}

/**
 * Live Profile screen (`#123`, `#124`, docs/design/screens.md section 4 screen 11).
 * Reads real player state from Convex (`api.players.me`, `api.tasks.list`, `api.record.mine` / `ofPlayer`,
 * and `api.disputed.mine` / `ofPlayer` from `#504` / `#542`) and shows it on one sheet. Never renders `DEMO_PROFILE`.
 */
export function ProfileScreen({
  playerId,
  player: otherPlayer,
  lifeSkills: otherSkills,
  isOwn,
  onProgress,
}: ProfileScreenProps = {}) {
  const { signOut } = useAuthActions();
  const viewingOther = Boolean(playerId);
  const resolvedIsOwn = isOwn ?? !viewingOther;

  const me = useQuery(api.players.me, viewingOther ? "skip" : {});
  const tasks = useQuery(api.tasks.list, viewingOther ? "skip" : {});
  const myRecord = useQuery(api.record.mine, viewingOther ? "skip" : {});
  const theirRecord = useQuery(api.record.ofPlayer, playerId ? { playerId } : "skip");
  const myDisputed = useQuery(api.disputed.mine, viewingOther ? "skip" : {});
  const theirDisputed = useQuery(api.disputed.ofPlayer, playerId ? { playerId } : "skip");

  const nobody = viewingOther ? !otherPlayer && theirRecord === null && theirDisputed === null : me === null || tasks === null;
  if (nobody) {
    return (
      <div className="anc-pn anc-note">
        <p>No player profile is available yet.</p>
      </div>
    );
  }

  const player: ServerProfilePlayer | undefined = viewingOther
    ? (otherPlayer ??
      (theirRecord === undefined && theirDisputed === undefined
        ? undefined
        : { displayName: theirRecord?.player.displayName ?? "", totalLevel: Number.NaN }))
    : (me ?? undefined);
  const lifeSkills = viewingOther ? (otherSkills ?? []) : tasks?.lifeSkills;
  const profile =
    player && lifeSkills
      ? buildProfileView({
          player,
          lifeSkills,
          isOwn: resolvedIsOwn,
          disputed: viewingOther ? theirDisputed : myDisputed,
          record: viewingOther ? theirRecord : myRecord,
        })
      : undefined;

  return (
    <div className="anc-profile-page">
      <ProfileScreenStyles />
      <ProfileScreenView profile={profile} energy={player?.energy} onSignOut={() => void signOut()} onProgress={onProgress} testTools={!viewingOther && <TestToolsButton />} {...(!viewingOther && player && { face: <OwnFace name={player.displayName} />, removeFace: <RemoveFace name={player.displayName} /> })} />
      {profile && resolvedIsOwn && !viewingOther && <SavedErrors />}
    </div>
  );
}
