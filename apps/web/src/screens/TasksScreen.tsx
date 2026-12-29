import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { AddPhoto } from "../photo/EntryPhoto";
import { Button, Chevron, Loading, PixelIcon } from "../ui-kit";
import { OPENED_TODAY } from "../../../../packages/game-rules/src/taskLimits.ts";
import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { celebrate } from "./moments/moments";
import { RoadBar } from "./RoadBar";
import { MapButton } from "./SkillMapButton";
import { SkillMapScreen } from "./SkillMapScreen";
import { SkillMedal, SkillPicture } from "./SkillPicture";
import { skillName } from "./skillNames";
import { TasksScreenStyles } from "./tasksScreenStyles";
import {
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
  children?: ReactNode;
}

/** Tasks under one heading. How often they still count this week is said once there, or on the plates if it differs. */
function Plates({ name, tasks, picks, onPress, children }: PlatesProps) {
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
      {tasks.map((task, index) => (
        <Plate key={task.id} item={task} picked={picks.some((one) => one.id === task.id)} week={same ? null : weeks[index]} onPress={onPress} />
      ))}
    </section>
  );
}

/** An activity whose branches have steps of their own: one branch shows at a time. */
function Branches({ name, branches, picks, onPress }: { name: string; branches: readonly Activity[] } & Pick<PlatesProps, "picks" | "onPress">) {
  const [open, setOpen] = useState(() => firstBranch(branches));
  const shown = branches.find((branch) => branch.name === open) ?? branches[0]!;
  const mark = ({ tasks }: Activity) => (tasks.some((task) => task.done) ? "done" : tasks.some((task) => picks.some((one) => one.id === task.id)) ? "picked" : undefined);
  return (
    <Plates name={name} tasks={shown.tasks} picks={picks} onPress={onPress}>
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

export interface SkillPaneProps {
  view: SkillView;
  picks: readonly Loggable[];
  /** What was logged just now. It shows beside the button until something else is picked. */
  logged: readonly Logged[];
  /** The goals that finished by themselves with it. */
  finished?: readonly Loggable[];
  /** Goes right after each thing that was logged: the place for "Add photo". */
  afterLog?: (logged: Logged) => ReactNode;
  sending: boolean;
  onPress: (item: Loggable) => void;
  onLog: () => void;
  onBack: () => void;
  /** Opens the skill map on this skill. */
  onMap?: () => void;
}

/** One skill: what counts today, what pays once, the goals, and what opens next. Nothing counts before Log. */
export function SkillPane({ view, picks, logged, finished = [], afterLog, sending, onPress, onLog, onBack, onMap }: SkillPaneProps) {
  const { skill, today, goal: aim, quests, goals, later } = view;
  const isPicked = (item: Loggable) => picks.some((one) => one.id === item.id);
  const tasks = today.flatMap((activity) => activity.tasks);
  const [nearest] = later;
  // An activity with one open task needs no heading of its own: those stand together under Today.
  const single = today.filter((activity) => activity.tasks.length === 1).flatMap((activity) => activity.tasks);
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
        {choices.map((activity) => {
          const name = `${activity.name}, pick one`;
          const branches = branchesOf(activity);
          return branches.length > 1 && branches.some(({ tasks: steps }) => steps.length > 1) ? (
            <Branches key={name} name={name} branches={branches} picks={picks} onPress={onPress} />
          ) : (
            <Plates key={name} name={name} tasks={activity.tasks} picks={picks} onPress={onPress} />
          );
        })}
        {single.length > 0 && <Plates name="Today" tasks={single} picks={picks} onPress={onPress} />}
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
        {picks.length === 0 && logged.length > 0 && (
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
        )}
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
  logged: SkillPaneProps["logged"];
  finished?: SkillPaneProps["finished"];
  afterLog?: SkillPaneProps["afterLog"];
  sending: boolean;
  message: string | null;
  onOpen: (id: string | null) => void;
  onPress: (item: Loggable) => void;
  onLog: () => void;
  /** Opens the skill map, on one skill or on all of them. */
  onMap?: (skill: string | null) => void;
}

/** The Tasks screen: the skills, today or one skill, and the road of the total level. */
export function TasksView({ list, open, picks, logged, finished, afterLog, sending, message, onOpen, onPress, onLog, onMap }: TasksViewProps) {
  const views = list.lifeSkills.map((skill) => skillView(list, skill));
  const shown = views.find(({ skill }) => skill.id === open);
  return (
    <div className={cx("anc-tk", shown && "anc-tk--one")}>
      <TasksScreenStyles />
      <SkillTray skills={list.lifeSkills} open={shown?.skill.id ?? null} onOpen={onOpen} />
      {shown ? (
        <SkillPane key={shown.skill.id} view={shown} picks={picks} logged={logged} finished={finished} afterLog={afterLog} sending={sending} onPress={onPress} onLog={onLog} onBack={() => onOpen(null)} onMap={onMap && (() => onMap(shown.skill.id))} />
      ) : (
        <Today views={views} onOpen={onOpen} />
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
  const { message, run } = useAction();
  const [open, setOpen] = useState<string | null>(initialSkill);
  const [picks, setPicks] = useState<readonly Loggable[]>([]);
  const [logged, setLogged] = useState<readonly Logged[]>([]);
  const [sending, setSending] = useState(false);
  const [map, setMap] = useState<{ from: string | null } | null>(null);
  const [finished, setFinished] = useState<readonly Loggable[]>([]);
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

  const log = () =>
    void run(async () => {
      before.current = list;
      setSending(true);
      setLogged([]);
      setFinished([]);
      try {
        await logPicks(picks, tick, (one) => {
          setPicks((left) => left.filter(({ id }) => id !== one.item.id));
          setLogged((done) => [...done, one]);
        });
      } finally {
        setSending(false);
      }
    });

  return (
    <TasksView
      list={list}
      open={open}
      picks={picks}
      logged={logged}
      finished={finished}
      afterLog={({ item, entryId }) => <AddPhoto entryId={entryId} task={item.label} />}
      sending={sending}
      message={message}
      onOpen={openSkill}
      onPress={(item) => setPicks((now) => picksAfterPress(now, item))}
      onLog={log}
      onMap={(from) => setMap({ from })}
    />
  );
}
