import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { AddPhoto } from "../photo/EntryPhoto";
import { Button, Chevron, Loading, PixelIcon } from "../ui-kit";
import { OPENED_TODAY } from "../../../../packages/game-rules/src/taskLimits.ts";
import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { celebrate } from "./moments/moments";
import { Over } from "./Over";
import { RemoveEntry } from "./RemoveEntry";
import { RoadBar } from "./RoadBar";
import { MapButton } from "./SkillMapButton";
import { SkillMapScreen } from "./SkillMapScreen";
import { SkillMedal, SkillPicture } from "./SkillPicture";
import { skillName } from "./skillNames";
import { TasksScreenStyles } from "./tasksScreenStyles";
import {
  afterTap,
  branchesOf,
  finishedSince,
  firstBranch,
  logPicks,
  picksAfterPress,
  readyGoals,
  replaces,
  skillView,
  weekWords,
  xpOf,
  type Activity,
  type Loggable,
  type Logged,
  type QuestItem,
  type SkillItem,
  type SkillView,
  type TaskItem,
  type TaskListView,
} from "./tasksView";
import { useAction } from "./useAction";
import { useSettled } from "./useSettled";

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

interface PlateProps {
  item: Loggable;
  picked: boolean;
  /** "1 of 2 this week", where the heading does not say it already. */
  week?: string | null;
  onPress: (item: Loggable) => void;
}

/** One thing to log: a plate you press. Done is pressed in and green, and what no longer counts today is faded. */
function Plate({ item, picked, week, onPress }: PlateProps) {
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
        {shut && item.whyNot === OPENED_TODAY ? <small>From tomorrow</small> : week && <small>{week}</small>}
        {item.done && <span className="anc-sr-only">, done</span>}
      </span>
      <span className="anc-plate__xp">+{item.xp} XP</span>
      <span className="anc-plate__energy">{energy > 0 && <Energy>{energy}</Energy>}</span>
    </button>
  );
}

/** The colours of every glass in a row, once. */
const GlassPaint = () => (
  <svg className="anc-tk-paint" aria-hidden="true">
    <defs>
      <linearGradient id="anc-glass-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8FDCEB" />
        <stop offset="0.45" stopColor="#3C93B8" />
        <stop offset="1" stopColor="#1A4E74" />
      </linearGradient>
      <linearGradient id="anc-glass-gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8A5A1C" />
        <stop offset="0.3" stopColor="#FFE9A0" />
        <stop offset="0.6" stopColor="#E3A02C" />
        <stop offset="1" stopColor="#7A4A10" />
      </linearGradient>
    </defs>
  </svg>
);

/** A small glass with a rim and a foot of gold, full or empty. */
const Glass = ({ full }: { full: boolean }) => (
  <svg viewBox="0 0 30 38" aria-hidden="true">
    <path className="anc-glass__body" d="M4 5 6.6 33Q6.9 36 9.6 36H20.4Q23.1 36 23.4 33L26 5Z" />
    {full && (
      <>
        <path d="M5 11.5 6.9 32.6Q7 34.4 9.6 34.4H20.4Q23 34.4 23.1 32.6L25 11.5Z" fill="url(#anc-glass-water)" />
        <ellipse cx="15" cy="11.5" rx="10" ry="2" fill="#C9F2F7" />
      </>
    )}
    <path d="M7.6 13 9 30" stroke="#FFF" strokeWidth="1.8" strokeLinecap="round" opacity={full ? 0.6 : 0.3} />
    <path d="M6.6 32.4 6.7 33.4Q7 36 9.6 36H20.4Q23 36 23.3 33.4L23.4 32.4Q15 34.6 6.6 32.4Z" fill="url(#anc-glass-gold)" />
    <ellipse className="anc-glass__rim" cx="15" cy="5" rx="11" ry="2.6" />
    <path className="anc-glass__line" d="M4 5 6.6 33Q6.9 36 9.6 36H20.4Q23.1 36 23.4 33L26 5" />
  </svg>
);

interface CountPlateProps {
  item: TaskItem;
  /** Fills the next one, or takes the last one back. */
  onTap: (item: TaskItem, full: boolean) => void;
}

/**
 * A task that is done bit by bit: a row of glasses to tap, and it logs itself with the last. The row is two buttons: all
 * that is still empty fills the next glass, so a thumb need not aim, and the last full one takes itself back.
 */
function CountPlate({ item, onTap }: CountPlateProps) {
  const { times, one, many } = item.throughTheDay!;
  const full = item.full ?? 0;
  const shut = !item.done && item.whyNot !== undefined;
  const row = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, index) => (
      <span key={from + index} className="anc-tk-one">
        {one === "glass" ? <Glass full={from + index < full} /> : <i data-full={from + index < full || undefined} />}
      </span>
    ));
  return (
    <div className={cx("anc-plate anc-plate--count", item.done && "anc-plate--done", shut && "anc-plate--shut")} role="group" aria-label={item.label} title={shut ? item.whyNot : undefined}>
      <span className="anc-plate__tick" aria-hidden="true">
        {item.done && <CorePixelIcon name="check" scale={1} />}
      </span>
      <span className="anc-plate__label">
        {item.label}
        <small role="status">
          {shut && item.whyNot === OPENED_TODAY ? "From tomorrow" : `${full} of ${times} ${many}`}
          {item.done && <span className="anc-sr-only">, done</span>}
        </small>
      </span>
      <span className="anc-tk-row">
        <GlassPaint />
        {full > 1 && (
          <span key="before" style={{ flexGrow: full - 1 }}>
            {row(0, full - 1)}
          </span>
        )}
        {full > 0 && (
          <button key="last" type="button" aria-label={`Take the last ${one} back`} onClick={() => onTap(item, false)}>
            {row(full - 1, full)}
          </button>
        )}
        {full < times && (
          <button key="next" type="button" className="anc-tk-next" style={{ flexGrow: times - full }} aria-label={`Add a ${one}`} disabled={shut} onClick={() => onTap(item, true)}>
            {row(full, times)}
          </button>
        )}
      </span>
      <span className="anc-plate__xp">+{item.xp} XP</span>
      <span className="anc-plate__energy">{item.energy > 0 && <Energy>{item.energy}</Energy>}</span>
    </div>
  );
}

/** A weekly or monthly goal: the days so far. It is never picked: it finishes by itself with its last day. */
function Goal({ goal }: { goal: TaskItem }) {
  const days = goal.days ?? 1;
  const sofar = goal.done ? days : Math.min(goal.daysDone ?? 0, days);
  return (
    <div className={cx("anc-tk-goal", goal.done && "anc-tk-goal--done")}>
      <span>
        {goal.done ? <CorePixelIcon name="check" scale={1} /> : `${sofar}/${days}`}
        {goal.done && <span className="anc-sr-only">Done: </span>}
      </span>
      <span className="anc-plate__label">{goal.label}</span>
      <Meter value={sofar} of={days} />
      <span className="anc-plate__xp">+{goal.xp} XP</span>
    </div>
  );
}

/** The one goal of the skill, in gold on wood. It can be read from the start and picked once the skill opened it. */
function BigGoal({ goal, picked, onPress }: { goal: QuestItem } & Omit<PlateProps, "item">) {
  const comesByItself = goal.days !== undefined;
  const shut = goal.done || comesByItself || goal.whyNot !== undefined;
  return (
    <button
      type="button"
      className={cx("anc-tk-aim", goal.done && "anc-tk-aim--done")}
      aria-pressed={shut ? undefined : picked}
      disabled={shut}
      title={goal.done ? undefined : (goal.whyNot ?? goal.whatCounts)}
      onClick={() => onPress(goal)}
    >
      <span className="anc-tk-aim__cup" aria-hidden="true">
        <CorePixelIcon name={goal.done || picked ? "check" : "trophy"} scale={2} />
      </span>
      <span className="anc-tk-aim__label">
        <span className="anc-sr-only">Goal: </span>
        {goal.label}
        {goal.done && <span className="anc-sr-only">, done</span>}
      </span>
      <span className="anc-plate__xp">
        +{goal.xp} XP
        {goal.locked && !goal.done && <small>Level {goal.opensAtLevel}</small>}
        {comesByItself && !goal.locked && !goal.done && goal.days! > 1 && (
          <small>
            {goal.daysDone}/{goal.days} days
          </small>
        )}
      </span>
    </button>
  );
}

interface PlatesProps {
  name: string;
  tasks: readonly TaskItem[];
  picks: readonly Loggable[];
  onPress: (item: Loggable) => void;
  onTap: CountPlateProps["onTap"];
  children?: ReactNode;
}

/** Tasks under one heading. How often they still count this week is said once there, or on the plates if it differs. */
function Plates({ name, tasks, picks, onPress, onTap, children }: PlatesProps) {
  const weeks = tasks.map(weekWords);
  const same = weeks.every((one) => one === weeks[0]);
  return (
    <section aria-label={name}>
      <h3 className="anc-orn">
        <span>
          {name}
          {same && weeks[0] && <small>{weeks[0]}</small>}
        </span>
      </h3>
      {children}
      {tasks.map((task, index) =>
        task.throughTheDay ? (
          <CountPlate key={task.id} item={task} onTap={onTap} />
        ) : (
          <Plate key={task.id} item={task} picked={picks.some((one) => one.id === task.id)} week={same ? null : weeks[index]} onPress={onPress} />
        ),
      )}
    </section>
  );
}

/** An activity whose branches have steps of their own: one branch shows at a time. */
function Branches({ name, branches, picks, onPress, onTap }: { name: string; branches: readonly Activity[] } & Pick<PlatesProps, "picks" | "onPress" | "onTap">) {
  const [open, setOpen] = useState(() => firstBranch(branches));
  const shown = branches.find((branch) => branch.name === open) ?? branches[0]!;
  const mark = ({ tasks }: Activity) => (tasks.some((task) => task.done) ? "done" : tasks.some((task) => picks.some((one) => one.id === task.id)) ? "picked" : undefined);
  return (
    <Plates name={name} tasks={shown.tasks} picks={picks} onPress={onPress} onTap={onTap}>
      <div className="anc-tk-branches">
        {branches.map((branch) => (
          <button key={branch.name} type="button" aria-pressed={branch === shown} data-mark={mark(branch)} onClick={() => setOpen(branch.name)}>
            {branch.name}
          </button>
        ))}
      </div>
    </Plates>
  );
}

interface JustLoggedProps {
  /** What was logged just now. */
  logged: readonly Logged[];
  /** The goals that finished by themselves with it. */
  finished?: readonly Loggable[];
  /** Goes right after each thing that was logged: the place for "Add photo". */
  afterLog?: (logged: Logged) => ReactNode;
}

/** What was logged just now, and the goals it finished. */
function JustLogged({ logged, finished = [], afterLog }: JustLoggedProps) {
  if (logged.length === 0) return null;
  return (
    <ul className={cx("anc-tk-logged", logged.length + finished.length > 1 && "anc-tk-logged--many")}>
      {logged.map((one) => (
        <li key={one.entryId}>
          <span className="anc-plate__tick" aria-hidden="true">
            <CorePixelIcon name="check" scale={1} />
          </span>
          <span className="anc-tk-logged__label" role="status">
            <span className={cx(logged.length > 1 && "anc-sr-only")}>Logged </span>
            {one.item.label}
          </span>
          {afterLog?.(one)}
        </li>
      ))}
      {finished.map((goal) => (
        <li key={goal.id}>
          <span className="anc-plate__tick" aria-hidden="true">
            <CorePixelIcon name="trophy" scale={1} />
          </span>
          <span className="anc-tk-logged__label" role="status">
            <span className="anc-sr-only">Goal done: </span>
            {goal.label}
          </span>
          <span className="anc-plate__xp">+{goal.xp} XP</span>
        </li>
      ))}
    </ul>
  );
}

interface TodayProps extends JustLoggedProps {
  views: readonly SkillView[];
  onOpen: (id: string) => void;
  onTap: CountPlateProps["onTap"];
}

/** What is tapped through the day, ready to tap, and then what was done today, one row for each skill. */
function Today({ views, onOpen, onTap, ...justLogged }: TodayProps) {
  return (
    <section className="anc-pn anc-tk-today" aria-labelledby="anc-tk-today">
      <h2 className="anc-orn" id="anc-tk-today">
        Today
      </h2>
      {views.flatMap(({ counted }) => counted).map((task) => (
        <CountPlate key={task.id} item={task} onTap={onTap} />
      ))}
      <JustLogged {...justLogged} />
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

/** What was logged just now shows beside the button until something else is picked. */
export interface SkillPaneProps extends JustLoggedProps {
  view: SkillView;
  picks: readonly Loggable[];
  sending: boolean;
  onPress: (item: Loggable) => void;
  /** A tap on a glass, or whatever else is counted through the day. */
  onTap: CountPlateProps["onTap"];
  onLog: () => void;
  onBack: () => void;
  /** Opens the skill map on this skill. */
  onMap?: () => void;
}

/** One skill: what counts today, what pays once, the goals, and what opens next. Nothing counts before Log. */
export function SkillPane({ view, picks, logged, finished, afterLog, sending, onPress, onTap, onLog, onBack, onMap }: SkillPaneProps) {
  const { skill, today, counted, goal: aim, quests, goals, later } = view;
  const isPicked = (item: Loggable) => picks.some((one) => one.id === item.id);
  const tasks = today.flatMap((activity) => activity.tasks);
  const [nearest] = later;
  // An activity with one open task needs no heading of its own: those stand together under Today.
  const single = today.filter((activity) => activity.tasks.length === 1).flatMap((activity) => activity.tasks).filter((task) => !counted.includes(task));
  const choices = today.filter((activity) => activity.tasks.length > 1);
  // A quest says what counts for it in the server's own words, as soon as it is picked.
  const quest = [...quests, ...(aim ? [aim] : [])].find(isPicked);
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
        {onMap && <MapButton onPress={onMap} />}
      </header>

      <div className="anc-tk-skill__list">
        {aim && <BigGoal goal={aim} picked={isPicked(aim)} onPress={onPress} />}
        {/* What is tapped many times a day comes first, so nobody has to look for it. */}
        {counted.length > 0 && <Plates name="Through the day" tasks={counted} picks={picks} onPress={onPress} onTap={onTap} />}
        {choices.map((activity) => {
          const name = `${activity.name}, pick one`;
          const branches = branchesOf(activity);
          return branches.length > 1 && branches.some(({ tasks: steps }) => steps.length > 1) ? (
            <Branches key={name} name={name} branches={branches} picks={picks} onPress={onPress} onTap={onTap} />
          ) : (
            <Plates key={name} name={name} tasks={activity.tasks} picks={picks} onPress={onPress} onTap={onTap} />
          );
        })}
        {single.length > 0 && <Plates name="Today" tasks={single} picks={picks} onPress={onPress} onTap={onTap} />}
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
              <Goal key={goal.id} goal={goal} />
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
        {picks.length === 0 && <JustLogged logged={logged} finished={finished} afterLog={afterLog} />}
        <Button variant="primary" className="anc-tk-log" disabled={picks.length === 0 || sending} onClick={onLog}>
          {sending ? "Saving…" : picks.length > 1 ? `Log ${picks.length}` : picks.some(replaces) ? "Change" : "Log"}
          {picks.length > 0 && !sending && <small>+{xpOf(picks, tasks)} XP</small>}
        </Button>
      </footer>
    </section>
  );
}

export interface TasksViewProps extends JustLoggedProps {
  list: TaskListView;
  /** The skill that is open, or null for all of them. */
  open: string | null;
  picks: readonly Loggable[];
  sending: boolean;
  message: string | null;
  onOpen: (id: string | null) => void;
  onPress: (item: Loggable) => void;
  onTap: CountPlateProps["onTap"];
  onLog: () => void;
  /** Opens the skill map, on one skill or on all of them. */
  onMap?: (skill: string | null) => void;
}

/** The Tasks screen: the skills, today or one skill, and the road of the total level. */
export function TasksView({ list, open, picks, logged, finished, afterLog, sending, message, onOpen, onPress, onTap, onLog, onMap }: TasksViewProps) {
  const views = list.lifeSkills.map((skill) => skillView(list, skill));
  const shown = views.find(({ skill }) => skill.id === open);
  return (
    <div className={cx("anc-tk", shown && "anc-tk--one")}>
      <TasksScreenStyles />
      <SkillTray skills={list.lifeSkills} open={shown?.skill.id ?? null} onOpen={onOpen} />
      {shown ? (
        <SkillPane key={shown.skill.id} view={shown} picks={picks} logged={logged} finished={finished} afterLog={afterLog} sending={sending} onPress={onPress} onTap={onTap} onLog={onLog} onBack={() => onOpen(null)} onMap={onMap && (() => onMap(shown.skill.id))} />
      ) : (
        <Today views={views} logged={logged} finished={finished} afterLog={afterLog} onOpen={onOpen} onTap={onTap} />
      )}
      {/* An open skill has its own way to the map. */}
      <RoadBar onMap={onMap && !shown ? () => onMap(null) : undefined} />
      <p role="status" className={message ? "anc-tk-message" : "anc-sr-only"}>
        {message}
      </p>
    </div>
  );
}

export function TasksScreen({ initialSkill = null }: { initialSkill?: string | null } = {}) {
  const list = useQuery(api.tasks.list);
  const tick = useMutation(api.tasks.tick);
  const remove = useMutation(api.tasks.remove);
  // The glass is full as soon as it is tapped, and the server corrects it.
  const fill = useMutation(api.tasks.fill).withOptimisticUpdate((store, tap) => {
    const shown = store.getQuery(api.tasks.list, {});
    if (shown) store.setQuery(api.tasks.list, {}, afterTap(shown, tap));
  });
  const { message, run } = useAction();
  // Several glasses in a row need not wait for each other.
  const { message: tapMessage, run: runTap } = useAction(8);
  // The second tap of a double tap would land on the glass that was just filled, and empty it.
  const settled = useSettled(list?.tasks.map((task) => task.full ?? "").join());
  const [open, setOpen] = useState<string | null>(initialSkill);
  const [picks, setPicks] = useState<readonly Loggable[]>([]);
  const [logged, setLogged] = useState<readonly Logged[]>([]);
  const [sending, setSending] = useState(false);
  const [map, setMap] = useState<{ from: string | null } | null>(null);
  const [finished, setFinished] = useState<readonly Loggable[]>([]);
  /** The task whose last glass the player wants back, after it was logged. */
  const [takingBack, setTakingBack] = useState<string | null>(null);
  /** How everything stood before something was logged, until it is all sent. */
  const before = useRef<TaskListView | null>(null);
  useEffect(() => {
    if (sending || !before.current || !list) return;
    const levels = new Map(before.current.lifeSkills.map(({ id, level }) => [id, level]));
    for (const { id, level } of list.lifeSkills) if (level > (levels.get(id) ?? level)) celebrate({ kind: "level", skill: id, name: skillName(id), level });
    setFinished(finishedSince(before.current, list));
    before.current = null;
  }, [sending, list]);
  // Days that were there before goals finished by themselves: whoever opens this page gets those goals now.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const { id } of list ? readyGoals(list) : []) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      void tick({ taskId: id }).catch(() => {});
    }
  }, [list, tick]);

  if (!list) return <Loading />;

  const openSkill = (id: string | null) => {
    setOpen(id);
    setPicks([]);
    setLogged([]);
    setFinished([]);
    setTakingBack(null);
  };
  if (map) {
    return (
      <SkillMapScreen
        list={list}
        from={map.from}
        onLeave={(skill) => {
          setMap(null);
          if (skill !== open) openSkill(skill);
        }}
      />
    );
  }

  /** Something is about to be logged: what was logged before goes, and what this finishes is looked up afterwards. */
  const startLogging = () => {
    before.current = list;
    setSending(true);
    setLogged([]);
    setFinished([]);
  };
  const log = () =>
    void run(async () => {
      startLogging();
      try {
        await logPicks(picks, tick, (one) => {
          setPicks((left) => left.filter(({ id }) => id !== one.item.id));
          setLogged((done) => [...done, one]);
        });
      } finally {
        setSending(false);
      }
    });

  const tap = (item: TaskItem, full: boolean) => {
    const now = item.full ?? 0;
    const { times } = item.throughTheDay!;
    if (!full && !settled()) return;
    // The last one was logged: taking it back is removing that entry, and asks first.
    if (!full && now === times) return setTakingBack(item.id);
    const logs = full && now === times - 1;
    void runTap(async () => {
      if (logs) startLogging();
      try {
        const entryId = await fill({ taskId: item.id, place: full ? now + 1 : now, full });
        if (logs && entryId) setLogged([{ item, entryId }]);
      } finally {
        if (logs) setSending(false);
      }
    });
  };
  const back = list.tasks.find((task) => task.id === takingBack);
  const removeEntry = (entryId: Logged["entryId"]) =>
    void run(async () => {
      setTakingBack(null);
      setSending(true);
      try {
        await remove({ entryId });
        setLogged((done) => done.filter((one) => one.entryId !== entryId));
        setFinished([]);
      } finally {
        setSending(false);
      }
    });

  return (
    <>
      <TasksView
        list={list}
        open={open}
        picks={picks}
        logged={logged}
        finished={finished}
        afterLog={({ item, entryId }) => <AddPhoto entryId={entryId} task={item.label} />}
        sending={sending}
        message={message ?? tapMessage}
        onOpen={openSkill}
        onPress={(item) => setPicks((now) => picksAfterPress(now, item))}
        onTap={tap}
        onLog={log}
        onMap={(from) => setMap({ from })}
      />
      {back?.entry && (
        <Over label={back.label} className="anc-tk-sure" onClose={() => setTakingBack(null)}>
          <h2>{back.label}</h2>
          <RemoveEntry
            entry={{ ...back.entry, task: back.label }}
            sending={sending}
            onRemove={() => removeEntry(back.entry!.id)}
            onGoBack={() => setTakingBack(null)}
            asking
          />
        </Over>
      )}
    </>
  );
}
