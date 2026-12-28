import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type KeyboardEvent } from "react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId, Rhythm } from "../../../../packages/contracts/src/index.ts";
import {
  Badge,
  Button,
  Card,
  PixelIcon,
  SkillLevelsPanel,
  StatBar,
  type SkillLevelsView,
} from "../ui-kit";
import { CorePixelIcon, LIFE_SKILL_GUILD_META, type CorePixelGlyphName } from "./coreScreenStyles";
import { UnlocksCard } from "./UnlocksCard";
import { useAction } from "./useAction";

export const SKILL_NAMES: Record<LifeSkillId, string> = {
  running: "Running",
  tennis: "Tennis",
  golf: "Golf",
  survival: "Survival",
  cooking: "Cooking",
  strength: "Strength",
};

const RHYTHM_LABELS: Record<Rhythm, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

export type QuestBoardTab = "dailies" | "weeklies" | "monthlies" | "quests" | "skills";
export type SkillFilter = "all" | LifeSkillId;

export type TaskListView = NonNullable<FunctionReturnType<typeof api.tasks.list>>;
export type TaskItem = TaskListView["tasks"][number];
export type PlayerMeView = NonNullable<FunctionReturnType<typeof api.players.me>>;

export interface PrimaryTabDef {
  id: QuestBoardTab;
  label: string;
  rhythm?: Rhythm;
  icon: { kind: "kit"; name: "tasks" | "sparkle" } | { kind: "core"; name: CorePixelGlyphName };
}

export const PRIMARY_TABS: readonly PrimaryTabDef[] = [
  { id: "dailies", label: "Dailies", rhythm: "daily", icon: { kind: "kit", name: "tasks" } },
  { id: "weeklies", label: "Weeklies", rhythm: "weekly", icon: { kind: "core", name: "scroll" } },
  { id: "monthlies", label: "Monthlies", rhythm: "monthly", icon: { kind: "core", name: "trophy" } },
  { id: "quests", label: "Quests", icon: { kind: "kit", name: "sparkle" } },
  { id: "skills", label: "Skills & Unlocks", icon: { kind: "core", name: "xp" } },
];

const PRIMARY_TAB_IDS: readonly QuestBoardTab[] = PRIMARY_TABS.map((tab) => tab.id);

/** Returns tasks belonging to a primary category tab. */
export function tasksForTab(tasks: readonly TaskItem[], tab: QuestBoardTab): TaskItem[] {
  if (tab === "dailies") return tasks.filter((task) => task.rhythm === "daily");
  if (tab === "weeklies") return tasks.filter((task) => task.rhythm === "weekly");
  if (tab === "monthlies") return tasks.filter((task) => task.rhythm === "monthly");
  return [];
}

/** Filters a task list by the active Tier-2 skill sub-tab. */
export function filterTasksBySkill(tasks: readonly TaskItem[], skill: SkillFilter): TaskItem[] {
  if (skill === "all") return [...tasks];
  return tasks.filter((task) => task.lifeSkillId === skill);
}

/** Keyboard roving selection helper for horizontal ARIA tablists. */
export function nextTabFromKey<T extends string>(ids: readonly T[], current: T, key: string): T | null {
  if (ids.length === 0) return null;
  const idx = ids.indexOf(current);
  if (idx === -1) return null;
  if (key === "ArrowRight") return ids[(idx + 1) % ids.length];
  if (key === "ArrowLeft") return ids[(idx - 1 + ids.length) % ids.length];
  if (key === "Home") return ids[0];
  if (key === "End") return ids[ids.length - 1];
  return null;
}

export interface TasksBoardViewProps {
  list: TaskListView;
  me: PlayerMeView | null | undefined;
  activeTab: QuestBoardTab;
  selectedSkill: SkillFilter;
  sending: readonly string[];
  message: string | null;
  onTabChange: (tab: QuestBoardTab) => void;
  onSkillChange: (skill: SkillFilter) => void;
  onTick: (taskId: string) => void;
}

/** Pure presentational Witcher/MMORPG Multi-Tier Tabbed Quest Chronicle view (#90 & #41). */
export function TasksBoardView({
  list,
  me,
  activeTab,
  selectedSkill,
  sending,
  message,
  onTabChange,
  onSkillChange,
  onTick,
}: TasksBoardViewProps) {
  const dailyTasks = tasksForTab(list.tasks, "dailies");
  const weeklyTasks = tasksForTab(list.tasks, "weeklies");
  const monthlyTasks = tasksForTab(list.tasks, "monthlies");

  const dailyDone = dailyTasks.filter((task) => task.done).length;
  const weeklyDone = weeklyTasks.filter((task) => task.done).length;
  const monthlyDone = monthlyTasks.filter((task) => task.done).length;

  const dailyEnergyEarned = dailyTasks.filter((task) => task.done).reduce((sum, task) => sum + task.energy, 0);
  const xpEarned = list.tasks.filter((task) => task.done).reduce((sum, task) => sum + task.xp, 0);
  const skillsTrainedToday = list.lifeSkills.filter((skill) =>
    dailyTasks.some((task) => task.lifeSkillId === skill.id && task.done),
  ).length;
  const activeSkillsCount = list.lifeSkills.length;
  const allDailySealed = dailyTasks.length > 0 && dailyDone === dailyTasks.length;
  const dailyProgressPct = dailyTasks.length > 0 ? Math.round((dailyDone / dailyTasks.length) * 100) : 0;

  const skillById = new Map(list.lifeSkills.map((skill) => [skill.id, skill]));
  const isTaskTab = activeTab === "dailies" || activeTab === "weeklies" || activeTab === "monthlies";
  const tabTasks = tasksForTab(list.tasks, activeTab);
  const tabDone = tabTasks.filter((task) => task.done).length;
  const visibleTasks = filterTasksBySkill(tabTasks, selectedSkill);
  const focusedSkill = selectedSkill === "all" ? undefined : skillById.get(selectedSkill);
  const activeTabDef = PRIMARY_TABS.find((tab) => tab.id === activeTab) ?? PRIMARY_TABS[0];

  // Live server skill levels wired into SkillLevelsPanel (#41). Total level always comes from the server.
  const skillLevelsView: SkillLevelsView | undefined = me
    ? {
        totalLevel: me.totalLevel,
        skills: list.lifeSkills.map((skill) => ({
          id: skill.id,
          name: SKILL_NAMES[skill.id],
          level: skill.level,
          xpIntoLevel: skill.xpIntoLevel,
          xpForNextLevel: skill.xpForNextLevel,
        })),
      }
    : undefined;

  const primaryTabBadge = (tabId: QuestBoardTab): string => {
    if (tabId === "dailies") return `${dailyDone}/${dailyTasks.length}`;
    if (tabId === "weeklies") return `${weeklyDone}/${weeklyTasks.length}`;
    if (tabId === "monthlies") return `${monthlyDone}/${monthlyTasks.length}`;
    if (tabId === "quests") return "0";
    return me ? `Lv ${me.totalLevel}` : `${activeSkillsCount}`;
  };

  const skillFilterIds: readonly SkillFilter[] = ["all", ...list.lifeSkills.map((skill) => skill.id)];

  const handlePrimaryKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextTabFromKey(PRIMARY_TAB_IDS, activeTab, event.key);
    if (!next) return;
    event.preventDefault();
    onTabChange(next);
  };

  const handleSkillKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextTabFromKey(skillFilterIds, selectedSkill, event.key);
    if (!next) return;
    event.preventDefault();
    onSkillChange(next);
  };

  const headerMeta =
    me?.displayName && me?.day
      ? `${me.displayName} • Day ${me.day}`
      : me?.day
        ? `Day ${me.day}`
        : me?.displayName
          ? `${me.displayName}'s Shrine Board`
          : "Sunlit Shrine Board";

  return (
    <section className="anc-qb" aria-label="Quest Chronicle" data-quest-board="tabbed">
      {/* Compact Header Strip */}
      <header className="anc-qb-header">
        <div className="anc-qb-header__row">
          <div className="anc-qb-header__brand">
            <span className="anc-qb-header__medallion" aria-hidden="true">
              <PixelIcon name="tasks" scale={1} />
            </span>
            <div className="anc-qb-header__titles">
              <h2 className="anc-qb-header__title">Quest Chronicle</h2>
              <p className="anc-qb-header__meta">{headerMeta}</p>
            </div>
          </div>

          <div className="anc-qb-header__chips" aria-label="Daily quest summary">
            <span className="anc-qb-chip anc-qb-chip--energy" title="Energy earned from daily deeds">
              <CorePixelIcon name="energy" scale={1} />
              <span>+{dailyEnergyEarned} Energy</span>
            </span>
            <span className="anc-qb-chip anc-qb-chip--xp" title="Skill XP earned across active deeds">
              <CorePixelIcon name="xp" scale={1} />
              <span>+{xpEarned} XP</span>
            </span>
            <span
              className={allDailySealed ? "anc-qb-chip anc-qb-chip--guilds anc-qb-chip--complete" : "anc-qb-chip anc-qb-chip--guilds"}
              title="Active guilds trained today"
            >
              <PixelIcon name="sparkle" scale={1} />
              <span>
                {skillsTrainedToday}/{activeSkillsCount} Active
              </span>
            </span>
          </div>
        </div>

        <div
          className="anc-qb-header__progress"
          role="progressbar"
          aria-label="Daily quest progress"
          aria-valuenow={dailyDone}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, dailyTasks.length)}
        >
          <div className="anc-qb-header__progress-fill" style={{ width: `${dailyProgressPct}%` }} />
        </div>
      </header>

      {/* Tier-1 Primary Category Nav Bar */}
      <div className="anc-qb-tabs" role="tablist" aria-label="Quest categories">
        {PRIMARY_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`anc-qb-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`anc-qb-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              className={isActive ? "anc-qb-tab anc-qb-tab--active" : "anc-qb-tab"}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={handlePrimaryKeyDown}
            >
              <span className="anc-qb-tab__icon" aria-hidden="true">
                {tab.icon.kind === "kit" ? (
                  <PixelIcon name={tab.icon.name} scale={1} />
                ) : (
                  <CorePixelIcon name={tab.icon.name} scale={1} />
                )}
              </span>
              <span className="anc-qb-tab__label">{tab.label}</span>
              <span className="anc-qb-tab__count">{primaryTabBadge(tab.id)}</span>
            </button>
          );
        })}
      </div>

      {/* Tier-2 Sub-Navigation Skill Filter Bar (shown for Dailies, Weeklies, Monthlies) */}
      {isTaskTab && (
        <div className="anc-qb-subtabs" role="tablist" aria-label="Filter quests by life skill">
          <button
            type="button"
            role="tab"
            id="anc-qb-skill-all"
            aria-selected={selectedSkill === "all"}
            tabIndex={selectedSkill === "all" ? 0 : -1}
            className={selectedSkill === "all" ? "anc-qb-subtab anc-qb-subtab--active" : "anc-qb-subtab"}
            onClick={() => onSkillChange("all")}
            onKeyDown={handleSkillKeyDown}
          >
            <span>All</span>
            <span className="anc-qb-subtab__count">
              {tabDone}/{tabTasks.length}
            </span>
          </button>

          {list.lifeSkills.map((skill) => {
            const isSelected = selectedSkill === skill.id;
            const guildMeta = LIFE_SKILL_GUILD_META[skill.id];
            const skillTasks = tabTasks.filter((task) => task.lifeSkillId === skill.id);
            const skillDone = skillTasks.filter((task) => task.done).length;
            const isComplete = skillTasks.length > 0 && skillDone === skillTasks.length;
            const classes = [
              "anc-qb-subtab",
              `anc-core-guild--${skill.id}`,
              isSelected ? "anc-qb-subtab--active" : "",
              isComplete ? "anc-qb-subtab--done" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={skill.id}
                type="button"
                role="tab"
                id={`anc-qb-skill-${skill.id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className={classes}
                onClick={() => onSkillChange(skill.id)}
                onKeyDown={handleSkillKeyDown}
              >
                <CorePixelIcon name={guildMeta.glyph} scale={1} className="anc-qb-subtab__icon" />
                <span>{SKILL_NAMES[skill.id]}</span>
                <span className="anc-qb-subtab__count">
                  {skillDone}/{skillTasks.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Viewport Pane */}
      <div
        id={`anc-qb-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`anc-qb-tab-${activeTab}`}
        className="anc-qb-pane"
      >
        <p role="status" className={message ? "anc-core-status-banner anc-qb-status" : "anc-sr-only"}>
          {message}
        </p>

        {isTaskTab && (
          <div className="anc-qb-pane__inner">
            {focusedSkill && (
              <div
                className={`anc-qb-skill-strip anc-core-guild--${focusedSkill.id}`}
                aria-label={`${SKILL_NAMES[focusedSkill.id]}, level ${focusedSkill.level}`}
              >
                <div className="anc-qb-skill-strip__id">
                  <span className="anc-qb-skill-strip__emblem" aria-hidden="true">
                    <CorePixelIcon name={LIFE_SKILL_GUILD_META[focusedSkill.id].glyph} scale={1} />
                  </span>
                  <div className="anc-qb-skill-strip__text">
                    <strong className="anc-qb-skill-strip__name">{SKILL_NAMES[focusedSkill.id]}</strong>
                    <span className="anc-qb-skill-strip__guild">
                      {LIFE_SKILL_GUILD_META[focusedSkill.id].guildLabel}
                    </span>
                  </div>
                  <div className="anc-qb-skill-strip__badges">
                    {focusedSkill.xpForNextLevel === null && <Badge tone="ex">Max</Badge>}
                    <span className="anc-core-level-crest anc-qb-level-pill">
                      <span className="anc-sr-only">Level {focusedSkill.level}</span>
                      <span aria-hidden="true">Lv {focusedSkill.level}</span>
                    </span>
                  </div>
                </div>
                <div className="anc-qb-skill-strip__bar">
                  {focusedSkill.xpForNextLevel === null ? (
                    <StatBar
                      label="Max level reached"
                      ariaLabel={`${SKILL_NAMES[focusedSkill.id]} XP`}
                      value={1}
                      max={1}
                      tone="xp"
                      showNumbers={false}
                    />
                  ) : (
                    <StatBar
                      label="XP to next level"
                      ariaLabel={`${SKILL_NAMES[focusedSkill.id]} XP`}
                      value={focusedSkill.xpIntoLevel}
                      max={focusedSkill.xpForNextLevel}
                      tone="xp"
                    />
                  )}
                </div>
              </div>
            )}

            {visibleTasks.length > 0 ? (
              <ul className="anc-qb-grid">
                {visibleTasks.map((task) => {
                  const isSending = sending.includes(task.id);
                  const guildMeta = LIFE_SKILL_GUILD_META[task.lifeSkillId];
                  const skill = skillById.get(task.lifeSkillId);
                  const showActivity = task.activity && task.activity.toLowerCase() !== "sample";

                  return (
                    <li
                      key={task.id}
                      className={`anc-qb-card anc-core-guild--${task.lifeSkillId}${task.done ? " anc-qb-card--done" : ""}`}
                    >
                      <div className="anc-qb-card__info">
                        <div className="anc-qb-card__meta">
                          <span className="anc-qb-card__guild-chip">
                            <CorePixelIcon name={guildMeta.glyph} scale={1} />
                            <span>{SKILL_NAMES[task.lifeSkillId]}</span>
                            {skill && <span className="anc-qb-card__guild-lv">Lv {skill.level}</span>}
                          </span>
                          <span className={`anc-core-rhythm anc-core-rhythm--${task.rhythm}`}>
                            {RHYTHM_LABELS[task.rhythm]}
                          </span>
                          {showActivity && <span className="anc-core-quest__activity">{task.activity}</span>}
                        </div>

                        <span className="anc-qb-card__title">{task.label}</span>

                        <div className="anc-core-quest__rewards">
                          <Badge tone="level">
                            <CorePixelIcon name="xp" scale={1} />
                            <span>+{task.xp} XP</span>
                          </Badge>
                          {task.energy > 0 ? (
                            <Badge tone="energy">
                              <CorePixelIcon name="energy" scale={1} />
                              <span>+{task.energy} energy</span>
                            </Badge>
                          ) : (
                            <span className="anc-core-quest__xp-note">XP milestone</span>
                          )}
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        size="small"
                        className={task.done ? "anc-core-tick-btn anc-core-tick-btn--done" : "anc-core-tick-btn"}
                        disabled={task.done || isSending}
                        aria-label={task.done ? `${task.label}, done` : `Tick ${task.label}`}
                        onClick={() => onTick(task.id)}
                      >
                        {task.done ? (
                          <>
                            <CorePixelIcon name="check" scale={1} />
                            <span>Done</span>
                          </>
                        ) : isSending ? (
                          "Saving…"
                        ) : (
                          "Tick"
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="anc-qb-empty">
                <span className="anc-qb-empty__crest" aria-hidden="true">
                  <CorePixelIcon
                    name={selectedSkill === "all" ? "scroll" : LIFE_SKILL_GUILD_META[selectedSkill].glyph}
                    scale={2}
                  />
                </span>
                {selectedSkill !== "all" && tabTasks.length > 0 ? (
                  <>
                    <h3 className="anc-qb-empty__title">
                      No {activeTabDef.label.toLowerCase()} for {SKILL_NAMES[selectedSkill]} yet
                    </h3>
                    <p className="anc-qb-empty__copy">
                      Other guilds have {activeTabDef.label.toLowerCase()} open right now. Switch back to view them all.
                    </p>
                    <Button variant="secondary" size="small" onClick={() => onSkillChange("all")}>
                      Show all {activeTabDef.label}
                    </Button>
                  </>
                ) : (
                  <>
                    <h3 className="anc-qb-empty__title">No {activeTabDef.label} Posted Yet</h3>
                    <p className="anc-qb-empty__copy">
                      {activeTab === "weeklies"
                        ? "Weekly endurance milestones will gather here when posted by the guilds."
                        : activeTab === "monthlies"
                          ? "Monthly shrine challenges will appear here as your long-term goals unlock."
                          : "No daily deeds are posted right now."}
                    </p>
                    {activeTab !== "dailies" && (
                      <Button variant="primary" size="small" onClick={() => onTabChange("dailies")}>
                        View Daily Deeds
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "quests" && (
          <div className="anc-qb-pane__inner">
            <div className="anc-qb-empty anc-qb-empty--quests">
              <span className="anc-qb-empty__crest" aria-hidden="true">
                <CorePixelIcon name="trophy" scale={2} />
              </span>
              <h3 className="anc-qb-empty__title">Guild Quests Open Soon</h3>
              <p className="anc-qb-empty__copy">
                Multi-step shrine contracts and special quest chains will appear here once posted. Keep sealing daily deeds to build your skill levels and daily energy.
              </p>
              <Button variant="primary" size="small" onClick={() => onTabChange("dailies")}>
                View Daily Deeds
              </Button>
            </div>
          </div>
        )}

        {activeTab === "skills" && (
          <div className="anc-qb-skills-pane">
            <SkillLevelsPanel levels={skillLevelsView} title="Life Skill Mastery" />
            <UnlocksCard />
          </div>
        )}
      </div>
    </section>
  );
}

export interface TasksScreenProps {
  /** Initial Tier-1 category tab (defaults to "dailies"). */
  initialTab?: QuestBoardTab;
  /** Initial Tier-2 life skill filter (defaults to "all"). */
  initialSkill?: SkillFilter;
}

/** Sunlit Daylight Shrine Zero-Scroll Multi-Tier Tabbed Quest Chronicle (#90 & #41). */
export function TasksScreen({ initialTab = "dailies", initialSkill = "all" }: TasksScreenProps = {}) {
  const list = useQuery(api.tasks.list);
  const me = useQuery(api.players.me);
  const tick = useMutation(api.tasks.tick);
  const { message, run } = useAction(list?.tasks.length);
  const [sending, setSending] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<QuestBoardTab>(initialTab);
  const [selectedSkill, setSelectedSkill] = useState<SkillFilter>(initialSkill);

  if (!list) {
    return (
      <div className="anc-core-stack">
        <Card className="anc-core-loading-card">
          <span className="anc-core-loading-card__crest" aria-hidden="true">
            <CorePixelIcon name="scroll" scale={2} />
          </span>
          <p className="anc-core-loading-card__text" role="status">
            Loading…
          </p>
        </Card>
      </div>
    );
  }

  const handleTabChange = (nextTab: QuestBoardTab) => {
    setActiveTab(nextTab);
    setSelectedSkill("all");
  };

  const handleTick = (taskId: string) => {
    setSending((ids) => [...ids, taskId]);
    void run(async () => {
      try {
        await tick({ taskId });
      } finally {
        setSending((ids) => ids.filter((id) => id !== taskId));
      }
    });
  };

  return (
    <TasksBoardView
      list={list}
      me={me}
      activeTab={activeTab}
      selectedSkill={selectedSkill}
      sending={sending}
      message={message}
      onTabChange={handleTabChange}
      onSkillChange={setSelectedSkill}
      onTick={handleTick}
    />
  );
}
