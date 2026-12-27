import { Badge } from "./Badge";
import { Card } from "./Card";
import { StatBar } from "./StatBar";
import { cx } from "./cx";

/**
 * One skill's level, exactly as the server sends it (#40). Display only:
 * levels, XP and the level curve are calculated on the server (D-47, D-60).
 */
export interface SkillLevelView {
  /** Skill id from the content files, e.g. "running". Used as the list key. */
  id: string;
  /** Display name, e.g. "Running". */
  name: string;
  /** Current level. */
  level: number;
  /** XP earned since reaching the current level. */
  xpIntoLevel: number;
  /** XP this level needs before the next one. `null` means the skill is at max level. */
  xpForNextLevel: number | null;
}

/** Everything the levels display needs. `totalLevel` comes from the server, never summed here. */
export interface SkillLevelsView {
  totalLevel: number;
  skills: readonly SkillLevelView[];
}

const numberFormat = new Intl.NumberFormat("en-US");

/** Whole, non-negative XP count with thousands separators. Unknown values show as "–". */
export function formatXpCount(value: number): string {
  if (!Number.isFinite(value)) return "–";
  return numberFormat.format(Math.max(0, Math.round(value)));
}

/** A level as a whole number. Unknown values show as "–". */
export function formatLevel(level: number): string {
  if (!Number.isFinite(level)) return "–";
  return String(Math.max(0, Math.trunc(level)));
}

export interface TotalLevelBadgeProps {
  /** `undefined` while the server value is still loading. */
  totalLevel: number | undefined;
  className?: string;
}

/** Standalone Total Level pill for layouts without StatusBar (StatusBar already renders the header pill). */
export function TotalLevelBadge({ totalLevel, className }: TotalLevelBadgeProps) {
  const loading = totalLevel === undefined;
  const shown = loading ? "…" : formatLevel(totalLevel);
  return (
    <Badge tone="level" className={cx("anc-total-level", className)} aria-busy={loading || undefined}>
      <span className="anc-sr-only">{loading ? "Total level loading" : `Total level ${shown}`}</span>
      <span aria-hidden="true">Total Lv</span>
      <span className="anc-total-level__value" aria-hidden="true">
        {shown}
      </span>
    </Badge>
  );
}

export interface SkillLevelRowProps {
  skill: SkillLevelView;
  className?: string;
}

/** One skill: name, level badge and XP progress toward the next level. */
export function SkillLevelRow({ skill, className }: SkillLevelRowProps) {
  const level = formatLevel(skill.level);
  const atMax = skill.xpForNextLevel === null;
  return (
    <li className={cx("anc-skill", atMax && "anc-skill--max", className)}>
      <div className="anc-skill__head">
        <span className="anc-skill__name">{skill.name}</span>
        <span className="anc-skill__badges">
          {atMax && <Badge tone="ex">Max</Badge>}
          <Badge tone="level">
            <span className="anc-sr-only">Level {level}</span>
            <span aria-hidden="true">Lv {level}</span>
          </Badge>
        </span>
      </div>
      {skill.xpForNextLevel === null ? (
        <StatBar
          label="Max level reached"
          ariaLabel={`${skill.name} level progress`}
          value={1}
          max={1}
          tone="xp"
          showNumbers={false}
        />
      ) : (
        <StatBar
          label={
            <span className="anc-stat__numbers">
              {formatXpCount(skill.xpIntoLevel)} / {formatXpCount(skill.xpForNextLevel)} XP
            </span>
          }
          ariaLabel={`${skill.name} level progress`}
          value={skill.xpIntoLevel}
          max={skill.xpForNextLevel}
          tone="xp"
          showNumbers={false}
        />
      )}
    </li>
  );
}

export interface SkillLevelsPanelProps {
  /** Server data. `undefined` while loading (matches what a live query returns before data arrives). */
  levels: SkillLevelsView | undefined;
  /** Card heading. Defaults to "Skill levels". */
  title?: string;
  className?: string;
}

/** Total Level plus every skill's level and XP bar. Used on Home & Tasks and Profile (screens.md §4). */
export function SkillLevelsPanel({ levels, title = "Skill levels", className }: SkillLevelsPanelProps) {
  return (
    <Card title={title} className={cx("anc-skills", className)} aria-busy={levels === undefined || undefined}>
      {levels === undefined ? (
        <p className="anc-skills__note">Loading levels…</p>
      ) : (
        <>
          <div className="anc-skills__total">
            <span className="anc-skills__total-label">Total level</span>
            <span className="anc-skills__total-value">{formatLevel(levels.totalLevel)}</span>
          </div>
          {levels.skills.length === 0 ? (
            <p className="anc-skills__note">No skills to show yet.</p>
          ) : (
            <ul className="anc-skills__list">
              {levels.skills.map((skill) => (
                <SkillLevelRow key={skill.id} skill={skill} />
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
