import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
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
import { CorePixelIcon, LIFE_SKILL_GUILD_META } from "./coreScreenStyles";
import { UnlocksCard } from "./UnlocksCard";
import { useAction } from "./useAction";

export const SKILL_NAMES: Record<LifeSkillId, string> = {
  running: "Running",
  tennis: "Tennis",
  golf: "Golf",
  survival: "Survival",
  cooking: "Cooking",
};

const RHYTHM_LABELS: Record<Rhythm, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

/** Sunlit Daylight Shrine Daily Quest Board (#90 & #41). */
export function TasksScreen() {
  const list = useQuery(api.tasks.list);
  const me = useQuery(api.players.me);
  const tick = useMutation(api.tasks.tick);
  const { message, run } = useAction(list?.tasks.length);
  const [sending, setSending] = useState<string[]>([]);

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

  const send = (taskId: string) => {
    setSending((ids) => [...ids, taskId]);
    void run(async () => {
      try {
        await tick({ taskId });
      } finally {
        setSending((ids) => ids.filter((id) => id !== taskId));
      }
    });
  };

  const totalTasks = list.tasks.length;
  const completedTasks = list.tasks.filter((task) => task.done).length;
  const dailyTasks = list.tasks.filter((task) => task.rhythm === "daily");
  const dailyDone = dailyTasks.filter((task) => task.done).length;
  const activeSkillsCount = list.lifeSkills.length;
  const skillsTrainedToday = list.lifeSkills.filter((skill) =>
    list.tasks.some((task) => task.lifeSkillId === skill.id && task.done),
  ).length;

  const allDailySealed = dailyTasks.length > 0 && dailyDone === dailyTasks.length;
  const boardMotivation =
    completedTasks === 0
      ? "Tick real-life deeds below to earn Skill XP and sunlit Daily Energy."
      : allDailySealed
        ? "Every daily deed is sealed! The Daylight Shrine shines bright today."
        : "Your deeds are etched into the guild chronicle. Keep the streak alive!";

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

  return (
    <div className="anc-core-stack">
      <section className="anc-core-quest-hero" aria-label="Daily Quest Board summary">
        <div className="anc-core-quest-hero__trim">
          <span className="anc-core-quest-hero__eyebrow">
            <PixelIcon name="tasks" scale={1} />
            <span>DAILY QUEST BOARD</span>
          </span>
          {me?.day && <span className="anc-core-quest-hero__day-stamp">DAY {me.day}</span>}
        </div>
        <div className="anc-core-quest-hero__body">
          <div className="anc-core-quest-hero__top">
            <div>
              <h2 className="anc-core-quest-hero__title">
                {me?.displayName ? `${me.displayName}'s Quest Board` : "Daily Quest Board"}
              </h2>
              <p className="anc-core-quest-hero__subtitle">{boardMotivation}</p>
            </div>
            <div className="anc-core-kpi-row">
              <div className={allDailySealed ? "anc-core-kpi anc-core-kpi--complete" : "anc-core-kpi"}>
                <span className="anc-core-kpi__label">Daily Sealed</span>
                <span className="anc-core-kpi__value">
                  {dailyDone} / {dailyTasks.length}
                </span>
                <span className="anc-core-kpi__note">
                  {allDailySealed ? "All daily done" : "Earns XP + Energy"}
                </span>
              </div>
              <div className="anc-core-kpi">
                <span className="anc-core-kpi__label">Tasks Ticked</span>
                <span className="anc-core-kpi__value">
                  {completedTasks} / {totalTasks}
                </span>
                <span className="anc-core-kpi__note">All rhythms</span>
              </div>
              <div className="anc-core-kpi">
                <span className="anc-core-kpi__label">Active Guilds</span>
                <span className="anc-core-kpi__value">{activeSkillsCount}</span>
                <span className="anc-core-kpi__note">{skillsTrainedToday} trained today</span>
              </div>
            </div>
          </div>
          <StatBar
            label="Quest board progress"
            ariaLabel="Quest board progress"
            value={completedTasks}
            max={Math.max(1, totalTasks)}
            tone="health"
          />
        </div>
      </section>

      <p role="status" className={message ? "anc-core-status-banner" : "anc-sr-only"}>
        {message}
      </p>

      <SkillLevelsPanel levels={skillLevelsView} title="Life Skill Mastery" />

      <div className="anc-core-section-heading">
        <h2 className="anc-core-section-heading__title">
          <CorePixelIcon name="scroll" scale={2} />
          <span>Skill Guild Quests</span>
        </h2>
        <p className="anc-core-section-heading__sub">
          {completedTasks} OF {totalTasks} SEALED
        </p>
      </div>

      <div className="anc-core-guild-grid">
        {list.lifeSkills.map((skill) => {
          const skillName = SKILL_NAMES[skill.id];
          const guildMeta = LIFE_SKILL_GUILD_META[skill.id];
          const skillTasks = list.tasks.filter((task) => task.lifeSkillId === skill.id);
          const skillDoneCount = skillTasks.filter((task) => task.done).length;
          const atMax = skill.xpForNextLevel === null;

          return (
            <section
              key={skill.id}
              className={`anc-core-guild anc-core-guild--${skill.id}`}
              aria-label={`${skillName}, level ${skill.level}`}
            >
              <header className="anc-core-guild__header">
                <div className="anc-core-guild__identity">
                  <span className="anc-core-guild__emblem" aria-hidden="true">
                    <CorePixelIcon name={guildMeta.glyph} scale={2} />
                  </span>
                  <div className="anc-core-guild__titles">
                    <h3 className="anc-core-guild__name">{skillName}</h3>
                    <p className="anc-core-guild__meta">
                      {guildMeta.guildLabel} &bull; {skillDoneCount}/{skillTasks.length} sealed
                    </p>
                  </div>
                </div>
                <div className="anc-core-guild__crests">
                  {atMax && <Badge tone="ex">Max</Badge>}
                  <span className="anc-core-level-crest">
                    <span className="anc-sr-only">Level {skill.level}</span>
                    <span aria-hidden="true">Lv {skill.level}</span>
                  </span>
                </div>
              </header>

              <div className="anc-core-guild__body">
                <div className="anc-core-guild__xp">
                  {atMax ? (
                    <StatBar
                      label="Max level reached"
                      ariaLabel={`${skillName} XP`}
                      value={1}
                      max={1}
                      tone="xp"
                      showNumbers={false}
                    />
                  ) : (
                    <StatBar
                      label="XP to next level"
                      ariaLabel={`${skillName} XP`}
                      value={skill.xpIntoLevel}
                      max={skill.xpForNextLevel ?? skill.xpIntoLevel}
                      tone="xp"
                    />
                  )}
                </div>

                {skillTasks.length === 0 ? (
                  <p className="anc-core-guild__empty">No quests posted for this guild yet.</p>
                ) : (
                  <ul className="anc-core-quest-list">
                    {skillTasks.map((task) => {
                      const isSending = sending.includes(task.id);
                      const showActivity = task.activity && task.activity.toLowerCase() !== "sample";
                      return (
                        <li
                          key={task.id}
                          className={task.done ? "anc-core-quest anc-core-quest--done" : "anc-core-quest"}
                        >
                          <div className="anc-core-quest__info">
                            <div className="anc-core-quest__tags">
                              <span className={`anc-core-rhythm anc-core-rhythm--${task.rhythm}`}>
                                {RHYTHM_LABELS[task.rhythm]}
                              </span>
                              {showActivity && <span className="anc-core-quest__activity">{task.activity}</span>}
                            </div>
                            <span className="anc-core-quest__label">{task.label}</span>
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
                            onClick={() => send(task.id)}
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
                )}
              </div>
            </section>
          );
        })}
      </div>

      <UnlocksCard />
    </div>
  );
}
