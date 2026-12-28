import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { Card, ProfilePanel, type DisputedView, type ProfileView } from "../ui-kit";
import { SavedErrors } from "./SavedErrors";
import { SKILL_NAMES } from "./TasksScreen";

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
        name: SKILL_NAMES[skill.id],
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
  /** Only wired when `profile?.isOwn` is true. */
  onSignOut?: () => void;
}

/** Presentational wrapper around `ProfilePanel` for live screens and tests. */
export function ProfileScreenView({ profile, onSignOut }: ProfileScreenViewProps) {
  return <ProfilePanel profile={profile} onSignOut={profile?.isOwn ? onSignOut : undefined} />;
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
}

/**
 * Live Profile screen (`#123`, docs/design/screens.md section 4 screen 11).
 * Reads real player state from Convex (`api.players.me`, `api.tasks.list`, `api.record.mine` / `ofPlayer`,
 * and `api.disputed.mine` / `ofPlayer` from `#504` / `#542`) and mounts `ProfilePanel`. Never renders `DEMO_PROFILE`.
 */
export function ProfileScreen({ playerId, player: otherPlayer, lifeSkills: otherSkills, isOwn }: ProfileScreenProps = {}) {
  const { signOut } = useAuthActions();
  const viewingOther = Boolean(playerId);
  const resolvedIsOwn = isOwn ?? !viewingOther;

  const me = useQuery(api.players.me, viewingOther ? "skip" : {});
  const tasks = useQuery(api.tasks.list, viewingOther ? "skip" : {});
  const myRecord = useQuery(api.record.mine, viewingOther ? "skip" : {});
  const theirRecord = useQuery(api.record.ofPlayer, playerId ? { playerId } : "skip");
  const myDisputed = useQuery(api.disputed.mine, viewingOther ? "skip" : {});
  const theirDisputed = useQuery(api.disputed.ofPlayer, playerId ? { playerId } : "skip");

  if (viewingOther) {
    if (theirDisputed === undefined && theirRecord === undefined && !otherPlayer) {
      return <ProfileScreenView profile={undefined} />;
    }
    if (!otherPlayer && theirRecord === null && theirDisputed === null) {
      return (
        <Card title="Profile">
          <p>No player profile is available yet.</p>
        </Card>
      );
    }
    const targetPlayer: ServerProfilePlayer = otherPlayer ?? {
      displayName: theirRecord?.player.displayName ?? "",
      totalLevel: Number.NaN,
    };
    const profile = buildProfileView({
      player: targetPlayer,
      lifeSkills: otherSkills ?? [],
      isOwn: resolvedIsOwn,
      disputed: theirDisputed,
      record: theirRecord,
    });
    return <ProfileScreenView profile={profile} onSignOut={resolvedIsOwn ? () => void signOut() : undefined} />;
  }

  if (me === undefined || tasks === undefined) {
    return <ProfileScreenView profile={undefined} />;
  }

  if (me === null || tasks === null) {
    return (
      <Card title="Profile">
        <p>No player profile is available yet.</p>
      </Card>
    );
  }

  const profile = buildProfileView({
    player: me,
    lifeSkills: tasks.lifeSkills,
    isOwn: resolvedIsOwn,
    disputed: myDisputed,
    record: myRecord,
  });

  return (
    <>
      <ProfileScreenView profile={profile} onSignOut={resolvedIsOwn ? () => void signOut() : undefined} />
      <SavedErrors />
    </>
  );
}
