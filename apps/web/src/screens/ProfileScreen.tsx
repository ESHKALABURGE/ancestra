import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import {
  Badge,
  Button,
  Card,
  formatCount,
  formatEnergy,
  HowToPlayGuide,
  PixelIcon,
  ProfilePanel,
  SoundToggleButton,
  type DisputedView,
  type ProfileView,
} from "../ui-kit";
import { ProfileScreenStyles } from "./profileScreenStyles";
import { SavedErrors } from "./SavedErrors";
import { skillName } from "./skillNames";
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

/** Formats the passport summary crest for Disputed % without fabricating 0% or using em dashes. */
export function formatPassportDisputed(disputed: DisputedView | null | undefined): string {
  if (disputed === undefined) return "Loading...";
  if (disputed === null || disputed.percent === null || !Number.isFinite(disputed.percent)) {
    return "None yet";
  }
  return `${Math.round(Math.min(100, Math.max(0, disputed.percent)))}%`;
}

/** Formats Total Level for the passport crest without em dashes when unavailable on partial lookups. */
function formatPassportLevel(totalLevel: number | undefined): string {
  if (totalLevel === undefined || !Number.isFinite(totalLevel)) return "Pending";
  return formatCount(totalLevel);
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
  /** Only wired when `profile?.isOwn` is true. */
  onSignOut?: () => void;
}

/** Presentational wrapper around `ProfilePanel` for live screens and tests. */
export function ProfileScreenView({ profile, onSignOut }: ProfileScreenViewProps) {
  return <ProfilePanel profile={profile} onSignOut={profile?.isOwn ? onSignOut : undefined} />;
}

/** Sound, the guide and the news on a phone, where the top bar has no room for what is rarely needed. Wider screens keep them there. */
export function PhoneTools() {
  const [guideOpen, setGuideOpen] = useState(false);
  return (
    <div className="anc-phone-tools">
      <SoundToggleButton />
      <Button size="small" aria-haspopup="dialog" aria-expanded={guideOpen} onClick={() => setGuideOpen(true)}>
        How to play
      </Button>
      <WhatsNewButton className="anc-wn-open" />
      {guideOpen && <HowToPlayGuide open onClose={() => setGuideOpen(false)} />}
    </div>
  );
}

interface ProfilePassportBannerProps {
  isOwn: boolean;
  day?: string;
  energy?: number;
  totalLevel?: number;
  disputed: DisputedView | null | undefined;
  onBack?: () => void;
}

function ProfilePassportBanner({
  isOwn,
  day,
  energy,
  totalLevel,
  disputed,
  onBack,
}: ProfilePassportBannerProps) {
  const showEnergy = isOwn && energy !== undefined && Number.isFinite(energy);
  const energyOwed = showEnergy && Math.trunc(energy) < 0;
  const energyText = showEnergy ? formatEnergy(energy) : null;
  const levelText = formatPassportLevel(totalLevel);
  const disputedText = formatPassportDisputed(disputed);

  return (
    <Card tone="highlight" className="anc-profile-passport" aria-label="Traveler Shrine Passport">
      <div className="anc-profile-passport__top">
        <div className="anc-profile-passport__heading">
          <span className="anc-profile-passport__eyebrow">
            <PixelIcon name="crown" scale={1} />
            <span>{isOwn ? "TRAVELER SHRINE PASSPORT" : "TRAVELER SHRINE RECORD"}</span>
          </span>
          <h2 className="anc-profile-passport__title">
            {isOwn ? "Traveler Shrine Passport" : "Fellow Traveler Record"}
          </h2>
          <p className="anc-profile-passport__subtitle">
            {isOwn
              ? "Registered bearer of the Daylight Shrine"
              : "Public honesty, PvP record, and mastery ledger in the Daylight Shrine"}
          </p>
        </div>
        <div className="anc-profile-passport__meta">
          {isOwn && day && <Badge tone="info">Shrine Day · {day}</Badge>}
          {isOwn && <WhatsNewButton variant="ghost" className="anc-wn-open" />}
          {onBack && (
            <Button size="small" variant="ghost" onClick={onBack}>
              Back to Tasks
            </Button>
          )}
        </div>
      </div>

      <div className={showEnergy ? "anc-profile-crests" : "anc-profile-crests anc-profile-crests--other"}>
        {showEnergy && energyText !== null && (
          <div className={energyOwed ? "anc-profile-crest anc-profile-crest--owed" : "anc-profile-crest anc-profile-crest--energy"}>
            <span className="anc-profile-crest__icon" aria-hidden="true">
              <PixelIcon name="sparkle" scale={2} />
            </span>
            <div className="anc-profile-crest__body">
              <span className="anc-profile-crest__label">Daily Energy</span>
              <span className="anc-profile-crest__value">{energyText}</span>
              <span className="anc-profile-crest__hint">
                {energyOwed ? "Owed energy comes off what you earn next" : "Resets daily at your shrine hour"}
              </span>
            </div>
          </div>
        )}

        <div className="anc-profile-crest anc-profile-crest--level">
          <span className="anc-profile-crest__icon" aria-hidden="true">
            <PixelIcon name="crown" scale={2} />
          </span>
          <div className="anc-profile-crest__body">
            <span className="anc-profile-crest__label">Total Level</span>
            <span className="anc-profile-crest__value">{levelText}</span>
            <span className="anc-profile-crest__hint">Combined mastery across all skills</span>
          </div>
        </div>

        <div className="anc-profile-crest anc-profile-crest--disputed">
          <span className="anc-profile-crest__icon" aria-hidden="true">
            <PixelIcon name="feed" scale={2} />
          </span>
          <div className="anc-profile-crest__body">
            <span className="anc-profile-crest__label">Disputed %</span>
            <span className="anc-profile-crest__value">{disputedText}</span>
            <span className="anc-profile-crest__hint">Cosmetic honesty mark only</span>
          </div>
        </div>
      </div>
    </Card>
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
  /** Optional back handler returning the player to their home Tasks screen on laptop. */
  onBack?: () => void;
}

/**
 * Live Profile screen (`#123`, `#124`, docs/design/screens.md section 4 screen 11).
 * Reads real player state from Convex (`api.players.me`, `api.tasks.list`, `api.record.mine` / `ofPlayer`,
 * and `api.disputed.mine` / `ofPlayer` from `#504` / `#542`) and renders the Daylight Shrine Traveler
 * Passport around `ProfilePanel`. Never renders `DEMO_PROFILE`.
 */
export function ProfileScreen({
  playerId,
  player: otherPlayer,
  lifeSkills: otherSkills,
  isOwn,
  onBack,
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

  if (viewingOther) {
    if (theirDisputed === undefined && theirRecord === undefined && !otherPlayer) {
      return (
        <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
          <ProfileScreenStyles />
          <ProfileScreenView profile={undefined} />
        </div>
      );
    }
    if (!otherPlayer && theirRecord === null && theirDisputed === null) {
      return (
        <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
          <ProfileScreenStyles />
          <Card tone="stone" className="anc-profile-empty" title="Profile">
            <p>No player profile is available yet.</p>
            {onBack && (
              <div className="anc-profile-empty__actions">
                <Button variant="ghost" onClick={onBack}>
                  Back to Tasks
                </Button>
              </div>
            )}
          </Card>
        </div>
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
    return (
      <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
        <ProfileScreenStyles />
        <ProfilePassportBanner
          isOwn={resolvedIsOwn}
          day={targetPlayer.day}
          energy={targetPlayer.energy}
          totalLevel={targetPlayer.totalLevel}
          disputed={profile.disputed}
          onBack={onBack}
        />
        <ProfileScreenView profile={profile} />
        {resolvedIsOwn && (
          <Card tone="stone" className="anc-profile-gatehouse" title="Your account">
            <div className="anc-profile-gate">
              <p className="anc-profile-gate__copy">
                Your skills, creatures, and PvP record remain sealed in the shrine whenever you step away.
              </p>
              <Button variant="danger" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  if (me === undefined || tasks === undefined) {
    return (
      <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
        <ProfileScreenStyles />
        <ProfileScreenView profile={undefined} />
      </div>
    );
  }

  if (me === null || tasks === null) {
    return (
      <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
        <ProfileScreenStyles />
        <Card tone="stone" className="anc-profile-empty" title="Profile">
          <p>No player profile is available yet.</p>
          {onBack && (
            <div className="anc-profile-empty__actions">
              <Button variant="ghost" onClick={onBack}>
                Back to Tasks
              </Button>
            </div>
          )}
        </Card>
      </div>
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
    <div className="anc-profile-shell" data-profile-theme="daylight-shrine">
      <ProfileScreenStyles />
      <ProfilePassportBanner
        isOwn={resolvedIsOwn}
        day={me.day}
        energy={me.energy}
        totalLevel={me.totalLevel}
        disputed={profile.disputed}
        onBack={onBack}
      />
      {resolvedIsOwn && <PhoneTools />}
      <ProfileScreenView profile={profile} />
      {resolvedIsOwn && (
        <Card tone="stone" className="anc-profile-gatehouse" title="Your account">
          <div className="anc-profile-gate">
            <p className="anc-profile-gate__copy">
              Your skills, creatures, and PvP record remain sealed in the shrine whenever you step away.
            </p>
            <Button variant="danger" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </Card>
      )}
      {resolvedIsOwn && <SavedErrors />}
    </div>
  );
}
