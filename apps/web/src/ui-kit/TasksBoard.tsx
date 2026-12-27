import { useState, type ReactNode } from "react";
import { Badge } from "./Badge";
import { Card } from "./Card";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";
import { formatLevel, formatXpCount, type SkillLevelView } from "./SkillLevels";
import { StatBar } from "./StatBar";
import { formatCount, formatCountdown, formatEnergy } from "./StatusBar";

/** How often a task reopens. Matches the server's task rhythms. */
export type TaskRhythm = "daily" | "weekly" | "monthly";

/** One tab on the Home & Tasks screen: a rhythm, or the one-time Quests list (D-37). */
export type TasksTab = TaskRhythm | "quests";

/**
 * One tick-box task, exactly as the server sends it (D-05). Display only: the XP and Energy it pays
 * come from the economy file on the server (D-47); nothing here works them out.
 */
export interface TaskView {
  id: string;
  /** The life skill it trains, e.g. "running". Must match a `SkillLevelView.id` to sit under that skill. */
  lifeSkillId: string;
  label: string;
  rhythm: TaskRhythm;
  xp: number;
  energy: number;
  /** Already ticked in its current period. */
  done: boolean;
}

/** The "Today" strip. Each value comes from the server; any missing one shows "—". */
export interface TasksToday {
  energyEarned?: number;
  energyLeft?: number;
  resetInMs?: number;
  totalLevel?: number;
}

/** Everything the board shows, straight from the server. */
export interface TasksBoardView {
  today?: TasksToday;
  /** Skills in the order to show them. */
  skills: readonly SkillLevelView[];
  tasks: readonly TaskView[];
}

export interface TasksBoardProps {
  /** `undefined` while the server data is loading. */
  view: TasksBoardView | undefined;
  /** Which tab is open. */
  tab: TasksTab;
  onTabChange?: (tab: TasksTab) => void;
  /** Sends the player's choice. The server decides whether it counts and what it pays. */
  onTick?: (taskId: string) => void;
  /** Ticks sent and not yet answered: shown busy and not tappable twice. */
  pendingTaskIds?: readonly string[];
  /** The server's answer to the last tick, read out to screen readers. */
  message?: ReactNode;
  /** Soft-lock warning from the server (D-14). Shown as a banner when present. */
  softLockWarning?: ReactNode;
  /** Quests tab content. Until quests exist (docs/briefs/jasper.md Q7) a "no quests yet" note shows. */
  quests?: ReactNode;
  /** Prefix for the element ids this board uses. Change it only if two boards share a page. */
  idPrefix?: string;
}

export const TASK_TABS: readonly { id: TasksTab; label: string; note: string }[] = [
  { id: "daily", label: "Daily", note: "Daily tasks reopen at your reset time." },
  { id: "weekly", label: "Weekly", note: "Weekly tasks reopen once a week." },
  { id: "monthly", label: "Monthly", note: "Monthly tasks reopen once a month." },
  { id: "quests", label: "Quests", note: "Quests are one-time goals." },
];

/** The tasks of one rhythm, in the order the server sent them. */
export function tasksForRhythm(tasks: readonly TaskView[], rhythm: TaskRhythm): TaskView[] {
  return tasks.filter((task) => task.rhythm === rhythm);
}

/** How many tasks of one rhythm are ticked, out of how many. */
export function rhythmProgress(tasks: readonly TaskView[], rhythm: TaskRhythm): { done: number; total: number } {
  const shown = tasksForRhythm(tasks, rhythm);
  return { done: shown.filter((task) => task.done).length, total: shown.length };
}

/** Spoken name of a task's tick button. */
export function tickLabel(task: TaskView, sending = false): string {
  if (task.done) return `${task.label}, done`;
  return sending ? `${task.label}, sending` : `Tick ${task.label}`;
}

interface TaskGroup {
  key: string;
  skill: SkillLevelView | null;
  tasks: TaskView[];
}

/**
 * Tasks grouped under their skill, skills in the order given, empty skills left out.
 * A task whose skill is not in the list still shows, in an "Other tasks" group, so nothing tickable is hidden.
 */
export function groupBySkill(skills: readonly SkillLevelView[], tasks: readonly TaskView[]): TaskGroup[] {
  const known = new Set(skills.map((skill) => skill.id));
  const groups: TaskGroup[] = skills
    .map((skill) => ({ key: skill.id, skill, tasks: tasks.filter((task) => task.lifeSkillId === skill.id) }))
    .filter((group) => group.tasks.length > 0);
  const others = tasks.filter((task) => !known.has(task.lifeSkillId));
  if (others.length > 0) groups.push({ key: "other", skill: null, tasks: others });
  return groups;
}

function TodayStrip({ today, loading }: { today: TasksToday | undefined; loading: boolean }) {
  const tiles: { key: string; label: string; value: string }[] = [
    { key: "earned", label: "Energy earned today", value: formatEnergy(today?.energyEarned) },
    { key: "left", label: "Energy left", value: formatEnergy(today?.energyLeft) },
    { key: "reset", label: "Resets in", value: formatCountdown(today?.resetInMs) },
    { key: "total", label: "Total level", value: formatCount(today?.totalLevel) },
  ];
  return (
    <Card title="Today" tone="highlight" className="anc-tasks__today" aria-busy={loading || undefined}>
      <dl className="anc-tasks__tiles">
        {tiles.map((tile) => (
          <div key={tile.key} className={cx("anc-tasks__tile", `anc-tasks__tile--${tile.key}`)}>
            <dt className="anc-tasks__tile-label">{tile.label}</dt>
            <dd className="anc-tasks__tile-value">{tile.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function TaskRow({ task, sending, onTick }: { task: TaskView; sending: boolean; onTick?: (taskId: string) => void }) {
  return (
    <li className={cx("anc-task", task.done && "anc-task--done", sending && "anc-task--sending")}>
      <button
        type="button"
        className="anc-task__tick"
        disabled={task.done || sending || !onTick}
        aria-label={tickLabel(task, sending)}
        aria-busy={sending || undefined}
        onClick={onTick ? () => onTick(task.id) : undefined}
      >
        <span className="anc-task__box" aria-hidden="true">
          {task.done && <PixelIcon name="check" scale={2} />}
        </span>
        <span className="anc-task__label">{task.label}</span>
      </button>
      <span className="anc-task__rewards">
        <Badge tone="level">+{formatXpCount(task.xp)} XP</Badge>
        {task.energy > 0 && <Badge tone="energy">+{formatEnergy(task.energy)} Energy</Badge>}
      </span>
    </li>
  );
}

function SkillGroup({ group, pending, onTick }: { group: TaskGroup; pending: readonly string[]; onTick?: (taskId: string) => void }) {
  const { skill } = group;
  const name = skill?.name ?? "Other tasks";
  return (
    <li className="anc-tasks__skill">
      <div className="anc-tasks__skill-head">
        <h3 className="anc-tasks__skill-name">
          {name}
        </h3>
        {skill && (
          <Badge tone="level">
            <span className="anc-sr-only">Level {formatLevel(skill.level)}</span>
            <span aria-hidden="true">Lv {formatLevel(skill.level)}</span>
          </Badge>
        )}
      </div>
      {skill && (
        <StatBar
          label={
            skill.xpForNextLevel === null ? (
              "Max level reached"
            ) : (
              <span className="anc-stat__numbers">
                {formatXpCount(skill.xpIntoLevel)} / {formatXpCount(skill.xpForNextLevel)} XP
              </span>
            )
          }
          ariaLabel={`${skill.name} level progress`}
          value={skill.xpForNextLevel === null ? 1 : skill.xpIntoLevel}
          max={skill.xpForNextLevel ?? 1}
          tone="xp"
          showNumbers={false}
          className="anc-tasks__xp"
        />
      )}
      <ul className="anc-tasks__list">
        {group.tasks.map((task) => (
          <TaskRow key={task.id} task={task} sending={pending.includes(task.id)} onTick={onTick} />
        ))}
      </ul>
    </li>
  );
}

/**
 * Home & Tasks (screens.md §4, #87): today's Energy and reset, tick-box tasks by rhythm and skill,
 * each skill's level, Quests, and the soft-lock banner. Display only: it shows what the server sends
 * and reports the player's taps. Controlled: the parent owns which tab is open (see `TasksHome`).
 */
export function TasksBoard({
  view,
  tab,
  onTabChange,
  onTick,
  pendingTaskIds = [],
  message,
  softLockWarning,
  quests,
  idPrefix = "anc-tasks",
}: TasksBoardProps) {
  const panelId = `${idPrefix}-panel`;
  const current = TASK_TABS.find((t) => t.id === tab) ?? TASK_TABS[0];
  const hasWarning = softLockWarning !== undefined && softLockWarning !== null && softLockWarning !== false;
  return (
    <div className="anc-tasks">
      <TodayStrip today={view?.today} loading={view === undefined} />
      {hasWarning && (
        <div className="anc-tasks__warning" role="alert">
          <strong className="anc-tasks__warning-title">Heads up</strong> {softLockWarning}
        </div>
      )}
      <p className="anc-tasks__message" role="status">
        {message}
      </p>
      <Card title="Tasks" className="anc-tasks__board">
        <div className="anc-tasks__tabs" role="group" aria-label="Show tasks">
          {TASK_TABS.map((t) => {
            const progress = t.id === "quests" || !view ? null : rhythmProgress(view.tasks, t.id);
            return (
              <button
                key={t.id}
                type="button"
                className="anc-tasks__tab"
                aria-pressed={t.id === current.id}
                aria-controls={panelId}
                onClick={onTabChange ? () => onTabChange(t.id) : undefined}
              >
                <span>{t.label}</span>
                {progress && progress.total > 0 && (
                  <span className="anc-tasks__count">
                    <span className="anc-sr-only">, </span>
                    {progress.done}/{progress.total}
                    <span className="anc-sr-only"> done</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <section id={panelId} className="anc-tasks__panel" aria-label={`${current.label} tasks`} aria-busy={view === undefined || undefined}>
          <p className="anc-tasks__note">{current.note}</p>
          {current.id === "quests" ? (
            (quests ?? <p className="anc-tasks__empty">No quests yet.</p>)
          ) : view === undefined ? (
            <p className="anc-tasks__empty">Loading tasks…</p>
          ) : (
            <RhythmPanel view={view} rhythm={current.id} label={current.label} pending={pendingTaskIds} onTick={onTick} />
          )}
        </section>
      </Card>
    </div>
  );
}

function RhythmPanel({
  view,
  rhythm,
  label,
  pending,
  onTick,
}: {
  view: TasksBoardView;
  rhythm: TaskRhythm;
  label: string;
  pending: readonly string[];
  onTick?: (taskId: string) => void;
}) {
  const groups = groupBySkill(view.skills, tasksForRhythm(view.tasks, rhythm));
  if (groups.length === 0) return <p className="anc-tasks__empty">No {label.toLowerCase()} tasks yet.</p>;
  return (
    <ul className="anc-tasks__skills">
      {groups.map((group) => (
        <SkillGroup key={group.key} group={group} pending={pending} onTick={onTick} />
      ))}
    </ul>
  );
}

export interface TasksHomeProps extends Omit<TasksBoardProps, "tab" | "onTabChange"> {
  /** Tab open on first show. Defaults to Daily. */
  initialTab?: TasksTab;
}

/** `TasksBoard` that remembers its own open tab. Drop-in for the Tasks destination. */
export function TasksHome({ initialTab = "daily", ...rest }: TasksHomeProps) {
  const [tab, setTab] = useState<TasksTab>(initialTab);
  return <TasksBoard {...rest} tab={tab} onTabChange={setTab} />;
}
