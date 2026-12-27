import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { StatBar } from "./StatBar";
import { cx } from "./cx";

/** How often a task reopens (D-37). Mirrors the contracts' `Rhythm` without importing outside the kit. */
export type TaskRhythm = "daily" | "weekly" | "monthly";

/** The four tabs on the board: one per rhythm, plus one-time quests (screens.md §4, screen 2). */
export type TaskBoardTab = TaskRhythm | "quests";

export const TASK_BOARD_TABS: readonly { id: TaskBoardTab; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "quests", label: "Quests" },
];

/**
 * One tick-box task, exactly as the server sends it. Display only: XP and energy amounts
 * come from the economy file on the server (D-47). Weekly and monthly tasks send `energy: 0` (D-52).
 */
export interface TaskView {
  id: string;
  label: string;
  /** Display name of the life skill, e.g. "Running". */
  skillName: string;
  xp: number;
  energy: number;
  /** Already ticked in the current day, week or month. */
  done: boolean;
}

/** One one-time quest (D-37). Pays XP and unlock progress only, never energy (D-52). */
export interface QuestView {
  id: string;
  title: string;
  /** Optional one-line description of what finishes it. */
  detail?: string;
  /** Display name of the life skill it belongs to, if any. */
  skillName?: string;
  xp: number;
  done: boolean;
  /** Steps done so far, if the quest has several. Counted on the server. */
  progress?: { current: number; target: number };
}

/** Everything the board shows. `undefined` for any list means it is still loading. */
export interface TaskBoardView {
  daily: readonly TaskView[] | undefined;
  weekly: readonly TaskView[] | undefined;
  monthly: readonly TaskView[] | undefined;
  quests: readonly QuestView[] | undefined;
}

export interface TaskBoardProps {
  board: TaskBoardView;
  /** Called with a task or quest id when the player ticks it. The server decides what it pays. */
  onTick?: (id: string) => void;
  /** Ids being sent right now; their buttons are disabled so one tap never ticks twice. */
  pendingIds?: readonly string[];
  /** When each rhythm reopens, as the server words it, e.g. "Resets Monday". Shown under the tab. */
  resetNotes?: Partial<Record<TaskRhythm, string>>;
  /** Controlled tab. Leave out to let the board remember the tab itself. */
  activeTab?: TaskBoardTab;
  /** First tab when uncontrolled. Defaults to "daily". */
  defaultTab?: TaskBoardTab;
  onTabChange?: (tab: TaskBoardTab) => void;
  /** Card heading. Defaults to "Tasks". */
  title?: string;
  className?: string;
}

const EMPTY_TEXT: Record<TaskBoardTab, string> = {
  daily: "No daily tasks yet.",
  weekly: "No weekly tasks yet.",
  monthly: "No monthly tasks yet.",
  quests: "No quests yet.",
};

/** "2 of 5" style count for a tab. Loading lists show nothing. */
export function doneCount(items: readonly { done: boolean }[] | undefined): string | undefined {
  if (items === undefined) return undefined;
  return `${items.filter((item) => item.done).length}/${items.length}`;
}

/** A reward amount as a whole, non-negative number. */
function whole(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

interface TaskRowProps {
  task: TaskView;
  pending: boolean;
  onTick?: (id: string) => void;
}

/** One task: label, skill, what it pays, and its tick button. */
export function TaskRow({ task, pending, onTick }: TaskRowProps) {
  const xp = whole(task.xp);
  const energy = whole(task.energy);
  return (
    <li className={cx("anc-task", task.done && "anc-task--done")}>
      <div className="anc-task__text">
        <span className="anc-task__label">{task.label}</span>
        <span className="anc-task__skill">{task.skillName}</span>
      </div>
      <div className="anc-task__rewards">
        <Badge tone="level">+{xp} XP</Badge>
        {energy > 0 && <Badge tone="energy">+{energy} energy</Badge>}
      </div>
      <TickButton id={task.id} label={task.label} done={task.done} pending={pending} onTick={onTick} />
    </li>
  );
}

interface QuestRowProps {
  quest: QuestView;
  pending: boolean;
  onTick?: (id: string) => void;
}

/** One quest: title, detail, XP, optional step progress, and its tick button. */
export function QuestRow({ quest, pending, onTick }: QuestRowProps) {
  const xp = whole(quest.xp);
  const progress = quest.progress;
  return (
    <li className={cx("anc-task", "anc-task--quest", quest.done && "anc-task--done")}>
      <div className="anc-task__text">
        <span className="anc-task__label">{quest.title}</span>
        {quest.skillName && <span className="anc-task__skill">{quest.skillName}</span>}
        {quest.detail && <span className="anc-task__detail">{quest.detail}</span>}
      </div>
      <div className="anc-task__rewards">
        <Badge tone="level">+{xp} XP</Badge>
        <Badge tone="info">One time</Badge>
      </div>
      {progress && progress.target > 0 && (
        <StatBar
          className="anc-task__progress"
          label="Progress"
          ariaLabel={`${quest.title} progress`}
          value={progress.current}
          max={progress.target}
          tone="xp"
        />
      )}
      <TickButton id={quest.id} label={quest.title} done={quest.done} pending={pending} onTick={onTick} />
    </li>
  );
}

interface TickButtonProps {
  id: string;
  label: string;
  done: boolean;
  pending: boolean;
  onTick?: (id: string) => void;
}

function TickButton({ id, label, done, pending, onTick }: TickButtonProps) {
  if (done) {
    return (
      <Badge tone="success" className="anc-task__done">
        <span className="anc-sr-only">{label}, </span>Done
      </Badge>
    );
  }
  return (
    <Button
      variant="primary"
      size="small"
      className="anc-task__tick"
      disabled={pending || !onTick}
      aria-label={pending ? `Ticking ${label}` : `Tick ${label}`}
      onClick={() => onTick?.(id)}
    >
      {pending ? "Ticking…" : "Tick"}
    </Button>
  );
}

/**
 * The tasks board: Daily, Weekly, Monthly and Quests tabs (#89). Shows what the server sends and
 * reports which task was ticked. No XP, energy or reset maths happens here.
 */
export function TaskBoard({
  board,
  onTick,
  pendingIds = [],
  resetNotes = {},
  activeTab,
  defaultTab = "daily",
  onTabChange,
  title = "Tasks",
  className,
}: TaskBoardProps) {
  const [ownTab, setOwnTab] = useState<TaskBoardTab>(defaultTab);
  const tab = activeTab ?? ownTab;
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<TaskBoardTab, HTMLButtonElement | null>>>({});

  const select = (next: TaskBoardTab) => {
    if (activeTab === undefined) setOwnTab(next);
    onTabChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TASK_BOARD_TABS.findIndex((t) => t.id === tab);
    const last = TASK_BOARD_TABS.length - 1;
    const target =
      event.key === "ArrowRight" ? (index + 1) % TASK_BOARD_TABS.length
      : event.key === "ArrowLeft" ? (index - 1 + TASK_BOARD_TABS.length) % TASK_BOARD_TABS.length
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : undefined;
    if (target === undefined) return;
    event.preventDefault();
    const next = TASK_BOARD_TABS[target]!.id;
    select(next);
    tabRefs.current[next]?.focus();
  };

  const tabId = (id: TaskBoardTab) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;
  const items = board[tab];
  const resetNote = tab === "quests" ? "Quests are done once and never reset." : resetNotes[tab];

  return (
    <Card title={title} className={cx("anc-tasks", className)}>
      <div className="anc-tasks__tabs" role="tablist" aria-label="Task rhythm" onKeyDown={onKeyDown}>
        {TASK_BOARD_TABS.map(({ id, label }) => {
          const selected = id === tab;
          const count = doneCount(board[id]);
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={tabId(id)}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              className={cx("anc-tasks__tab", selected && "anc-tasks__tab--active")}
              onClick={() => select(id)}
            >
              <span>{label}</span>
              {count !== undefined && (
                <span className="anc-tasks__count">
                  <span className="anc-sr-only">, done </span>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        className="anc-tasks__panel"
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(tab)}
        aria-busy={items === undefined || undefined}
        tabIndex={0}
      >
        {resetNote && <p className="anc-tasks__note">{resetNote}</p>}
        {items === undefined ? (
          <p className="anc-tasks__note">Loading…</p>
        ) : items.length === 0 ? (
          <p className="anc-tasks__note">{EMPTY_TEXT[tab]}</p>
        ) : (
          <ul className="anc-tasks__list">
            {tab === "quests"
              ? (items as readonly QuestView[]).map((quest) => (
                  <QuestRow key={quest.id} quest={quest} pending={pendingIds.includes(quest.id)} onTick={onTick} />
                ))
              : (items as readonly TaskView[]).map((task) => (
                  <TaskRow key={task.id} task={task} pending={pendingIds.includes(task.id)} onTick={onTick} />
                ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
