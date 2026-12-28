import { useMutation, useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Card, Chevron, PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { RoadBar } from "./RoadBar";
import { SkillMedal, SkillPicture } from "./SkillPicture";
import { skillName } from "./skillNames";
import { TasksScreenStyles } from "./tasksScreenStyles";
import {
  logPicks,
  picksAfterPress,
  replaces,
  skillView,
  xpOf,
  type Loggable,
  type SkillItem,
  type SkillView,
  type TaskItem,
  type TaskListView,
} from "./tasksView";
import { useAction } from "./useAction";

const Energy = ({ children }: { children: ReactNode }) => (
  <span className="anc-tk-energy">
    <PixelIcon name="energy" scale={1} />
    <span className="anc-sr-only">Energy </span>
    {children}
  </span>
);

const Meter = ({ value, of, xp }: { value: number; of: number; xp?: boolean }) => (
  <span className={cx("anc-meter", xp && "anc-meter--xp")} aria-hidden="true">
    <i style={{ width: `${of > 0 ? Math.min(100, Math.round((value / of) * 100)) : 0}%` }} />
  </span>
);

/** Every skill the server sends as a tile, with its level. An empty last place says that more will come. */
function SkillTray({ skills, open, onOpen }: { skills: readonly SkillItem[]; open: string | null; onOpen: (id: string | null) => void }) {
  return (
    <nav className={cx("anc-tray", open && "anc-tray--strip")} aria-label="Skills">
      {skills.map(({ id, level }) => (
        <button
          key={id}
          type="button"
          className="anc-tile"
          aria-pressed={id === open}
          aria-label={`${skillName(id)}, level ${level}`}
          onClick={() => onOpen(id === open ? null : id)}
        >
          <SkillPicture id={id} />
          <span>{skillName(id)}</span>
          <b>{level}</b>
        </button>
      ))}
      {skills.length % 2 === 1 && (
        <span className="anc-tile anc-tile--more">
          <span>More to come</span>
        </span>
      )}
    </nav>
  );
}

/** What was done today, one row for each skill. */
function Today({ views, onOpen }: { views: readonly SkillView[]; onOpen: (id: string) => void }) {
  return (
    <section className="anc-pn anc-tk-today" aria-labelledby="anc-tk-today">
      <h2 className="anc-orn" id="anc-tk-today">
        Today
      </h2>
      {views.map(({ skill, done, energy, maxEnergy }) => (
        <button key={skill.id} type="button" className="anc-tk-day" onClick={() => onOpen(skill.id)}>
          <SkillMedal id={skill.id} done={done.length > 0} off={done.length === 0} />
          <span className="anc-tk-day__name">
            {skillName(skill.id)}
            <small>{done.map((task) => task.label).join(", ") || "Nothing yet"}</small>
          </span>
          <span className="anc-tk-day__energy">
            <Energy>
              {energy} / {maxEnergy}
            </Energy>
            <Meter value={energy} of={maxEnergy} />
          </span>
        </button>
      ))}
    </section>
  );
}

interface PlateProps {
  item: Loggable;
  picked: boolean;
  onPress: (item: Loggable) => void;
}

/** One thing to log: a plate you press. Done is pressed in and green, and what no longer counts today is faded. */
function Plate({ item, picked, onPress }: PlateProps) {
  const energy = "energy" in item ? item.energy : 0;
  const shut = !item.done && item.whyNot !== undefined;
  return (
    <button
      type="button"
      className={cx("anc-plate", item.done && "anc-plate--done", shut && "anc-plate--shut")}
      aria-pressed={item.done ? undefined : picked}
      disabled={item.done || shut}
      title={shut ? item.whyNot : undefined}
      onClick={() => onPress(item)}
    >
      <span className="anc-plate__tick" aria-hidden="true">
        {(item.done || picked) && <CorePixelIcon name="check" scale={1} />}
      </span>
      <span className="anc-plate__label">
        {item.label}
        {item.done && <span className="anc-sr-only">, done</span>}
      </span>
      <span className="anc-plate__xp">+{item.xp} XP</span>
      <span className="anc-plate__energy">{energy > 0 && <Energy>{energy}</Energy>}</span>
    </button>
  );
}

/** A weekly or monthly goal: the days so far, and a plate once there are enough. */
function Goal({ goal, picked, onPress }: { goal: TaskItem } & Omit<PlateProps, "item">) {
  const days = goal.days ?? 1;
  const sofar = Math.min(goal.daysDone ?? 0, days);
  if (goal.done || !goal.whyNot) return <Plate item={goal} picked={picked} onPress={onPress} />;
  return (
    <div className="anc-tk-goal">
      <span>
        {sofar}/{days}
      </span>
      <span className="anc-plate__label">{goal.label}</span>
      <Meter value={sofar} of={days} />
      <span className="anc-plate__xp">+{goal.xp} XP</span>
    </div>
  );
}

export interface SkillPaneProps {
  view: SkillView;
  picks: readonly Loggable[];
  sending: boolean;
  onPress: (item: Loggable) => void;
  onLog: () => void;
  onBack: () => void;
}

/** One skill: what counts today, what pays once, the goals, and what opens next. Nothing counts before Log. */
export function SkillPane({ view, picks, sending, onPress, onLog, onBack }: SkillPaneProps) {
  const { skill, today, quests, goals, later } = view;
  const isPicked = (item: Loggable) => picks.some((one) => one.id === item.id);
  const tasks = today.flatMap((activity) => activity.tasks);
  const [nearest] = later;
  // An activity with one open task needs no heading of its own: those stand together under Today.
  const single = today.filter((activity) => activity.tasks.length === 1).flatMap((activity) => activity.tasks);
  const choices = today.filter((activity) => activity.tasks.length > 1);
  const groups = [...choices.map(({ name, tasks: all }) => ({ name: `${name}, pick one`, tasks: all })), ...(single.length ? [{ name: "Today", tasks: single }] : [])];
  // A quest says what counts for it in the server's own words, as soon as it is picked.
  const quest = quests.find(isPicked);
  return (
    <section className="anc-pn anc-tk-skill" aria-labelledby="anc-tk-skill">
      <header className="anc-tk-skill__head">
        <button type="button" className="anc-round anc-tk-back" aria-label="All skills" onClick={onBack}>
          <Chevron to="left" />
        </button>
        <SkillMedal id={skill.id} />
        <h2 id="anc-tk-skill">
          {skillName(skill.id)} {skill.level}
        </h2>
        <div className="anc-tk-skill__xp">
          <span>{skill.xpForNextLevel === null ? "Highest level" : `${skill.xpIntoLevel} / ${skill.xpForNextLevel} XP`}</span>
          <Meter value={skill.xpForNextLevel === null ? 1 : skill.xpIntoLevel} of={skill.xpForNextLevel ?? 1} xp />
        </div>
      </header>

      <div className="anc-tk-skill__list">
        {groups.map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h3 className="anc-orn">{group.name}</h3>
            {group.tasks.map((task) => (
              <Plate key={task.id} item={task} picked={isPicked(task)} onPress={onPress} />
            ))}
          </section>
        ))}
        {quests.length > 0 && (
          <section aria-label="One time only">
            <h3 className="anc-orn">One time only</h3>
            {quests.map((one) => (
              <Plate key={one.id} item={one} picked={isPicked(one)} onPress={onPress} />
            ))}
          </section>
        )}
        {goals.length > 0 && (
          <section aria-label="Goals">
            <h3 className="anc-orn">Goals</h3>
            {goals.map((goal) => (
              <Goal key={goal.id} goal={goal} picked={isPicked(goal)} onPress={onPress} />
            ))}
          </section>
        )}
        {nearest && (
          <details className="anc-tk-later">
            <summary>
              <CorePixelIcon name="lock" scale={1} />
              <span>
                Level {nearest.opensAtLevel} opens “{nearest.label}”
              </span>
            </summary>
            <ul>
              {later.map((item) => (
                <li key={item.id}>
                  <CorePixelIcon name="lock" scale={1} />
                  <span className="anc-plate__label">{item.label}</span>
                  <span>Level {item.opensAtLevel}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <footer className="anc-tk-skill__foot">
        {quest && <p>{quest.whatCounts}</p>}
        <Button variant="primary" className="anc-tk-log" disabled={picks.length === 0 || sending} onClick={onLog}>
          {sending ? "Saving…" : picks.length > 1 ? `Log ${picks.length}` : picks.some(replaces) ? "Change" : "Log"}
          {picks.length > 0 && !sending && <small>+{xpOf(picks, tasks)} XP</small>}
        </Button>
      </footer>
    </section>
  );
}

export interface TasksViewProps {
  list: TaskListView;
  /** The skill that is open, or null for all of them. */
  open: string | null;
  picks: readonly Loggable[];
  sending: boolean;
  message: string | null;
  onOpen: (id: string | null) => void;
  onPress: (item: Loggable) => void;
  onLog: () => void;
}

/** The Tasks screen: the skills, today or one skill, and the road of the total level. */
export function TasksView({ list, open, picks, sending, message, onOpen, onPress, onLog }: TasksViewProps) {
  const views = list.lifeSkills.map((skill) => skillView(list, skill));
  const shown = views.find(({ skill }) => skill.id === open);
  return (
    <div className={cx("anc-tk", shown && "anc-tk--one")}>
      <TasksScreenStyles />
      <SkillTray skills={list.lifeSkills} open={shown?.skill.id ?? null} onOpen={onOpen} />
      {shown ? (
        <SkillPane view={shown} picks={picks} sending={sending} onPress={onPress} onLog={onLog} onBack={() => onOpen(null)} />
      ) : (
        <Today views={views} onOpen={onOpen} />
      )}
      <RoadBar />
      <p role="status" className={message ? "anc-tk-message" : "anc-sr-only"}>
        {message}
      </p>
    </div>
  );
}

export function TasksScreen({ initialSkill = null }: { initialSkill?: string | null } = {}) {
  const list = useQuery(api.tasks.list);
  const tick = useMutation(api.tasks.tick);
  const { message, run } = useAction();
  const [open, setOpen] = useState<string | null>(initialSkill);
  const [picks, setPicks] = useState<readonly Loggable[]>([]);
  const [sending, setSending] = useState(false);

  if (!list) {
    return (
      <Card className="anc-core-loading-card">
        <p className="anc-core-loading-card__text" role="status">
          Loading…
        </p>
      </Card>
    );
  }

  const log = () =>
    void run(async () => {
      setSending(true);
      try {
        await logPicks(picks, tick, ({ id }) => setPicks((left) => left.filter((one) => one.id !== id)));
      } finally {
        setSending(false);
      }
    });

  return (
    <TasksView
      list={list}
      open={open}
      picks={picks}
      sending={sending}
      message={message}
      onOpen={(id) => {
        setOpen(id);
        setPicks([]);
      }}
      onPress={(item) => setPicks((now) => picksAfterPress(now, item))}
      onLog={log}
    />
  );
}
