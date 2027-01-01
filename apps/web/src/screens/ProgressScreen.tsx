import { useAction as useServerAction, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { Chevron, formatCount, PixelIcon, picture } from "../ui-kit";
import { ClassFigure } from "./ClassFigure";
import { CorePixelIcon } from "./coreScreenStyles";
import { FamilyRecords } from "./FamilyRecords";
import { Egg } from "./moments/MomentShapes";
import { PlayerFace } from "./PlayerFace";
import { ProgressScreenStyles } from "./progressScreenStyles";
import { RoadBar } from "./RoadBar";
import { skillName } from "./skillNames";
import { VisitMap } from "./SkillMapScreen";
import { SkillPicture } from "./SkillPicture";
import { TasksScreenStyles } from "./tasksScreenStyles";
import { NotHereYet, useAskedOnce } from "./useAskedOnce";
import { PLAYER_SPRITE_SRC } from "./worldScreenStyles";

export type Progress = NonNullable<FunctionReturnType<typeof api.progress.all>>;
export type PlayerProgress = Progress["players"][number];
type Week = PlayerProgress["weeks"][number];

const TABS = [
  ["me", "Me"],
  ["family", "Family"],
  ["records", "Records"],
] as const;
export type ProgressTab = (typeof TABS)[number][0];

const sum = (numbers: readonly number[]) => numbers.reduce((total, one) => total + one, 0);
export const xpOf = ({ xp }: Week) => sum(Object.values(xp));
/** Everything a player has logged since the start. */
const allXp = ({ weeks }: PlayerProgress) => sum(weeks.map(xpOf));
const allDays = ({ weeks }: PlayerProgress) => sum(weeks.map(({ days }) => days));

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** "This week", "Last week", "Week of 5 Jan". */
export const weekWords = (weeks: readonly string[], index: number) =>
  index === weeks.length - 1 ? "This week" : index === weeks.length - 2 ? "Last week" : `Week of ${date.format(Date.parse(`${weeks[index]}T00:00:00Z`))}`;

/** The most weeks the chart has room for on a phone: one season. */
const MOST_WEEKS = 13;
/** A young season leaves room for this many, and from then on the chart is always full. */
const FEWEST_WEEKS = 6;

interface Layer {
  id: string;
  turn?: number;
  name: string;
  weeks: readonly Week[];
}

/** The XP of every week as columns, one on top of the other for more than one player. Pressing a week says what was in it. */
function WeekChart({ weeks, layers }: { weeks: readonly string[]; layers: readonly Layer[] }) {
  const last = weeks.length - 1;
  const [chosen, choose] = useState(last);
  const first = Math.max(0, weeks.length - MOST_WEEKS);
  const totals = weeks.map((_, index) => sum(layers.map((layer) => xpOf(layer.weeks[index]!))));
  const most = Math.max(1, ...totals.slice(first));
  const room = Math.max(0, FEWEST_WEEKS - weeks.length);
  return (
    <div className="anc-pg-weeks">
      <p className="anc-pg-weeks__said" aria-live="polite">
        <span>{weekWords(weeks, chosen)}</span> <b>{formatCount(totals[chosen]!)} XP</b>
      </p>
      <div className="anc-pg-weeks__bars" role="group" aria-label="XP of every week">
        {weeks.slice(first).map((week, place) => {
          const index = first + place;
          return (
            <button key={week} type="button" aria-pressed={index === chosen} aria-label={`${weekWords(weeks, index)}: ${formatCount(totals[index]!)} XP`} onClick={() => choose(index)}>
              <span style={{ height: `${(totals[index]! / most) * 100}%` }}>
                {layers.map(({ id, turn, weeks: own }) => {
                  const xp = xpOf(own[index]!);
                  return xp > 0 && <i key={id} data-turn={turn} style={{ flexGrow: xp }} />;
                })}
              </span>
            </button>
          );
        })}
        {/* So that the first weeks are columns and not walls. */}
        {Array.from({ length: room }, (_, index) => (
          <i key={index} className="anc-pg-weeks__ahead" aria-hidden="true" />
        ))}
      </div>
      {layers.length > 1 && (
        <ul className="anc-pg-weeks__who">
          {layers.map(({ id, turn, name, weeks: own }) => (
            <li key={id}>
              <PlayerFace name={name} turn={turn ?? 0} />
              <span>
                <b>{formatCount(xpOf(own[chosen]!))}</b> <small>XP</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One number on a plate, with its picture. */
function Plate({ title, emblem, value, of }: { title: string; emblem: ReactNode; value: number; of?: number }) {
  return (
    <li className="anc-rec anc-pg-plate">
      <span className="anc-medal anc-rec__emblem" aria-hidden="true">
        <span className="anc-medal__in">{emblem}</span>
      </span>
      <h3>{title}</h3>
      <b className="anc-rec__value">
        {formatCount(value)}
        {of !== undefined && <small> of {formatCount(of)}</small>}
      </b>
    </li>
  );
}

const PICTURES = {
  skills: <PixelIcon name="sparkle" scale={3} />,
  caught: <ClassFigure classId="emberoth" name="" still />,
  bred: <Egg cracked />,
  maps: <img className="anc-rec__walker" src={picture(PLAYER_SPRITE_SRC)} alt="" />,
  wins: <PixelIcon name="pvp" scale={3} />,
};

/** What one player has done: the way to the next thing that opens, the weeks, the six skills and the island. */
export function MyProgress({ progress, road }: { progress: Progress; road?: ReactNode }) {
  const me = progress.players[0]!;
  const thisWeek = me.weeks.at(-1)!;
  return (
    <>
      {road}
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-weeks">
        <h2 className="anc-orn" id="anc-pg-weeks">
          Week by week
        </h2>
        <WeekChart weeks={progress.weeks} layers={[{ id: me.id, name: me.name, weeks: me.weeks }]} />
        <dl className="anc-pg-sums">
          <div>
            <dt>Active this week</dt>
            <dd>
              {thisWeek.days} <small>of 7 days</small>
            </dd>
          </div>
          <div>
            <dt>Active days in all</dt>
            <dd>{formatCount(allDays(me))}</dd>
          </div>
          <div>
            <dt>XP in all</dt>
            <dd>{formatCount(allXp(me))}</dd>
          </div>
        </dl>
      </section>
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-skills">
        <h2 className="anc-orn" id="anc-pg-skills">
          Real life
        </h2>
        <ul className="anc-pg-skills">
          {me.lifeSkills.map(({ id, level, xpIntoLevel, xpForNextLevel }) => {
            const full = xpForNextLevel === null ? 100 : Math.round((xpIntoLevel / xpForNextLevel) * 100);
            const now = thisWeek.xp[id as LifeSkillId] ?? 0;
            return (
              <li key={id}>
                <span className="anc-medal" aria-hidden="true">
                  <span className="anc-medal__in">
                    <SkillPicture id={id} />
                  </span>
                </span>
                <h3>{skillName(id)}</h3>
                <b>
                  <span className="anc-sr-only">level </span>
                  {level}
                </b>
                <span className="anc-meter" aria-hidden="true">
                  <i style={{ width: `${full}%` }} />
                </span>
                <small>
                  {xpForNextLevel === null ? "Highest level" : `${formatCount(xpForNextLevel - xpIntoLevel)} XP to ${level + 1}`}
                  {now > 0 && <em>+{formatCount(now)} this week</em>}
                </small>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-island">
        <h2 className="anc-orn" id="anc-pg-island">
          On the island
        </h2>
        <ul className="anc-recs__plates anc-recs__plates--five">
          <Plate title="Skills found" emblem={PICTURES.skills} value={me.skills} of={progress.skillsInGame} />
          <Plate title="Maps seen" emblem={PICTURES.maps} value={me.maps} of={progress.mapsInGame} />
          <Plate title="Creatures caught" emblem={PICTURES.caught} value={me.caught} />
          <Plate title="Eggs hatched" emblem={PICTURES.bred} value={me.bred} />
          <Plate title="PvP wins" emblem={PICTURES.wins} value={me.wins} />
        </ul>
      </section>
    </>
  );
}

interface Row {
  title: string;
  emblem: ReactNode;
  of: (player: PlayerProgress) => number;
}

/** One number for each player, side by side. The highest shines, and nobody is ranked. */
function Rows({ title, rows, players }: { title: string; rows: readonly Row[]; players: readonly PlayerProgress[] }) {
  return (
    <tbody>
      <tr className="anc-pg-table__part">
        <th colSpan={players.length + 1} scope="colgroup">
          {title}
        </th>
      </tr>
      {rows.map((row) => {
        const values = players.map(row.of);
        const most = Math.max(...values);
        const equal = values.every((value) => value === most);
        return (
          <tr key={row.title}>
            <th scope="row">
              <span className="anc-medal" aria-hidden="true">
                <span className="anc-medal__in">{row.emblem}</span>
              </span>
              <span>{row.title}</span>
            </th>
            {values.map((value, index) => (
              <td key={players[index]!.id} data-most={(value === most && !equal) || undefined}>
                {formatCount(value)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

/** Everybody together and side by side. A player's plate opens their skill tree. */
export function FamilyProgress({ progress, onVisit }: { progress: Progress; onVisit: (playerId: string) => void }) {
  const { players, weeks } = progress;
  const all = (of: (player: PlayerProgress) => number) => formatCount(sum(players.map(of)));
  const skillRow = (id: LifeSkillId): Row => ({ title: skillName(id), emblem: <SkillPicture id={id} />, of: ({ lifeSkills }) => lifeSkills.find((skill) => skill.id === id)?.level ?? 1 });
  return (
    <>
      <ul className="anc-pg-people">
        {players.map(({ id, name, you, total }, turn) => (
          <li key={id}>
            <button type="button" className="anc-pn" aria-label={`${you ? "Your" : `${name}'s`} skill tree`} onClick={() => onVisit(id)}>
              <PlayerFace name={name} turn={turn} />
              <span>
                <b>{you ? "You" : name}</b>
                <small>Total level {formatCount(total)}</small>
              </span>
              <span className="anc-pg-people__go" aria-hidden="true">
                Skill tree <Chevron to="right" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-together">
        <h2 className="anc-orn" id="anc-pg-together">
          Together
        </h2>
        <WeekChart weeks={weeks} layers={players.map(({ id, name, weeks: own }, turn) => ({ id, name, turn, weeks: own }))} />
        <dl className="anc-pg-sums">
          <div>
            <dt>Levels</dt>
            <dd>{all(({ total }) => total)}</dd>
          </div>
          <div>
            <dt>Active days</dt>
            <dd>{all(allDays)}</dd>
          </div>
          <div>
            <dt>Creatures</dt>
            <dd>{all(({ caught, bred }) => caught + bred)}</dd>
          </div>
        </dl>
      </section>
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-beside">
        <h2 className="anc-orn" id="anc-pg-beside">
          Side by side
        </h2>
        <table className="anc-pg-table">
          <thead>
            <tr>
              <td />
              {players.map(({ id, name, you }, turn) => (
                <th key={id} scope="col">
                  <PlayerFace name={name} turn={turn} />
                  <span>{you ? "You" : name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <Rows title="Levels" players={players} rows={players[0]!.lifeSkills.map(({ id }) => skillRow(id))} />
          <Rows
            title="Real life"
            players={players}
            rows={[
              { title: "XP this week", emblem: <CorePixelIcon name="xp" scale={2} />, of: (player) => xpOf(player.weeks.at(-1)!) },
              { title: "Active days", emblem: <CorePixelIcon name="flame" scale={2} />, of: allDays },
            ]}
          />
          <Rows
            title="On the island"
            players={players}
            rows={[
              { title: "Skills found", emblem: PICTURES.skills, of: ({ skills }) => skills },
              { title: "Maps seen", emblem: PICTURES.maps, of: ({ maps }) => maps },
              { title: "Caught", emblem: PICTURES.caught, of: ({ caught }) => caught },
              { title: "Hatched", emblem: PICTURES.bred, of: ({ bred }) => bred },
              { title: "PvP wins", emblem: PICTURES.wins, of: ({ wins }) => wins },
            ]}
          />
        </table>
      </section>
    </>
  );
}

export interface ProgressScreenProps {
  startOn?: ProgressTab;
  onBack: () => void;
}

/** How far everybody is: yourself, the family side by side, and the family records. */
export function ProgressScreen({ startOn = "me", onBack }: ProgressScreenProps) {
  const ask = useServerAction(api.progress.all);
  const me = useQuery(api.feed.people)?.[0]?.id;
  const { shown, ...asked } = useAskedOnce<Progress>("progress", me, () => ask({}));
  const [tab, setTab] = useState<ProgressTab>(startOn);
  /** Whose skill tree is open. */
  const [visited, visit] = useState<string | null>(null);
  if (visited !== null) return <VisitMap playerId={visited === shown?.players[0]?.id ? undefined : visited} onLeave={() => visit(null)} />;
  return (
    <div className="anc-pg">
      {/* The road of the total level is the one of the Tasks page. */}
      <TasksScreenStyles />
      <ProgressScreenStyles />
      <div className="anc-pg__top">
        <button type="button" className="anc-round" aria-label="Back" onClick={onBack}>
          <Chevron to="left" />
        </button>
        <nav className="anc-tabs" aria-label="Whose progress">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>
      </div>
      {tab === "records" ? (
        <FamilyRecords />
      ) : !shown ? (
        <NotHereYet {...asked} />
      ) : tab === "me" ? (
        <MyProgress progress={shown} road={<RoadBar onMap={() => visit(shown.players[0]!.id)} />} />
      ) : (
        <FamilyProgress progress={shown} onVisit={visit} />
      )}
    </div>
  );
}
