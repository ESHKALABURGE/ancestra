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
const allDays = ({ weeks }: PlayerProgress) => sum(weeks.map(({ days }) => days));

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** "This week", "Last week", "Week of 5 Jan". */
export const weekWords = (weeks: readonly string[], index: number) =>
  index === weeks.length - 1 ? "This week" : index === weeks.length - 2 ? "Last week" : `Week of ${date.format(Date.parse(`${weeks[index]}T00:00:00Z`))}`;

/** Two rows of these fit on a phone, and a season is 13 weeks. */
const MOST_WEEKS = 14;

/** Every week as an orb of glass that fills with gold: full is the best week so far. Pressing one shows that week. */
function WeekOrbs({ weeks, totals, chosen, onChoose }: { weeks: readonly string[]; totals: readonly number[]; chosen: number; onChoose: (week: number) => void }) {
  const first = Math.max(0, weeks.length - MOST_WEEKS);
  const most = Math.max(1, ...totals.slice(first));
  return (
    <div className="anc-pg-orbs" role="group" aria-label="Weeks">
      {weeks.slice(first).map((week, place) => {
        const index = first + place;
        return (
          <button key={week} type="button" className="anc-pg-orb" aria-pressed={index === chosen} aria-label={`${weekWords(weeks, index)}: ${formatCount(totals[index]!)} XP`} onClick={() => onChoose(index)}>
            <span>
              <i style={{ height: `${(totals[index]! / most) * 100}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** What the chosen week was worth. */
const WeekSaid = ({ weeks, totals, chosen }: { weeks: readonly string[]; totals: readonly number[]; chosen: number }) => (
  <p className="anc-pg-said" aria-live="polite">
    <span>{weekWords(weeks, chosen)}</span> <b>{formatCount(totals[chosen]!)} XP</b>
  </p>
);

/** A flame for each day of the week, lit for a day with something logged. */
const DayFlames = ({ days }: { days: number }) => (
  <p className="anc-pg-flames">
    <span className="anc-sr-only">{days} of 7 days</span>
    {Array.from({ length: 7 }, (_, index) => (
      <span key={index} data-lit={index < days || undefined} aria-hidden="true">
        <CorePixelIcon name="flame" scale={2} />
      </span>
    ))}
  </p>
);

/** The painting of a skill in its gold frame. */
const SkillArt = ({ id, children }: { id: string; children?: ReactNode }) => (
  <span className="anc-pg-art">
    <SkillPicture id={id} />
    {children}
  </span>
);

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
  const { weeks } = progress;
  const [chosen, choose] = useState(weeks.length - 1);
  const totals = me.weeks.map(xpOf);
  return (
    <>
      {road}
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-weeks">
        <h2 className="anc-orn" id="anc-pg-weeks">
          Week by week
        </h2>
        <WeekOrbs weeks={weeks} totals={totals} chosen={chosen} onChoose={choose} />
        <div className="anc-pg-week">
          <WeekSaid weeks={weeks} totals={totals} chosen={chosen} />
          <DayFlames days={me.weeks[chosen]!.days} />
        </div>
        <ul className="anc-pg-shelf">
          {me.lifeSkills.map(({ id, level, xpIntoLevel, xpForNextLevel }) => {
            const full = xpForNextLevel === null ? 100 : Math.round((xpIntoLevel / xpForNextLevel) * 100);
            const earned = me.weeks[chosen]!.xp[id as LifeSkillId] ?? 0;
            return (
              <li key={id}>
                <SkillArt id={id}>
                  <b>
                    <span className="anc-sr-only">level </span>
                    {level}
                  </b>
                </SkillArt>
                <h3>{skillName(id)}</h3>
                <span className="anc-meter" aria-hidden="true">
                  <i style={{ width: `${full}%` }} />
                </span>
                <span className="anc-sr-only">{xpForNextLevel === null ? "Highest level" : `${formatCount(xpForNextLevel - xpIntoLevel)} XP to ${level + 1}`}</span>
                <small data-none={earned === 0 || undefined}>+{formatCount(earned)} XP</small>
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

interface Column {
  title: string;
  art: ReactNode;
  of: (player: PlayerProgress) => number;
}

/** The pictures on a shelf, and under each one everybody's number. The highest is on a gold coin, and nobody is ranked. */
function Shelf({ title, columns, players }: { title: string; columns: readonly Column[]; players: readonly PlayerProgress[] }) {
  return (
    <section className="anc-pn anc-pg-panel" aria-label={title}>
      <h2 className="anc-orn">{title}</h2>
      <table className="anc-pg-table">
        <thead>
          <tr>
            <td />
            {columns.map((column) => (
              <th key={column.title} scope="col">
                {column.art}
                <span>{column.title}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((player, turn) => (
            <tr key={player.id}>
              <th scope="row">
                <span>
                  <PlayerFace name={player.name} turn={turn} />
                  <span>{player.you ? "You" : player.name}</span>
                </span>
              </th>
              {columns.map((column) => {
                const values = players.map(column.of);
                const value = values[turn]!;
                const most = Math.max(...values);
                return (
                  <td key={column.title} data-most={(value === most && values.some((other) => other !== most)) || undefined}>
                    <span>{formatCount(value)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const Emblem = ({ children }: { children: ReactNode }) => (
  <span className="anc-medal anc-rec__emblem" aria-hidden="true">
    <span className="anc-medal__in">{children}</span>
  </span>
);

/** Everybody together and side by side. A player's line opens their skill tree. */
export function FamilyProgress({ progress, onVisit }: { progress: Progress; onVisit: (playerId: string) => void }) {
  const { players, weeks } = progress;
  const [chosen, choose] = useState(weeks.length - 1);
  const totals = weeks.map((_, index) => sum(players.map((player) => xpOf(player.weeks[index]!))));
  const ofWeek = players.map((player) => xpOf(player.weeks[chosen]!));
  const most = Math.max(...ofWeek);
  return (
    <>
      <section className="anc-pn anc-pg-panel" aria-labelledby="anc-pg-together">
        <h2 className="anc-orn" id="anc-pg-together">
          Together
        </h2>
        <WeekOrbs weeks={weeks} totals={totals} chosen={chosen} onChoose={choose} />
        <WeekSaid weeks={weeks} totals={totals} chosen={chosen} />
        <ul className="anc-pg-people">
          {players.map(({ id, name, you, total }, turn) => (
            <li key={id}>
              <button type="button" aria-label={`${you ? "Your" : `${name}'s`} skill tree`} onClick={() => onVisit(id)}>
                <span className="anc-pg-people__face">
                  <PlayerFace name={name} turn={turn} />
                  {most > 0 && ofWeek[turn] === most && <PixelIcon name="crown" scale={2} />}
                </span>
                <b>{you ? "You" : name}</b>
                <small>Level {formatCount(total)}</small>
                <span className="anc-pg-people__xp">
                  {formatCount(ofWeek[turn]!)} <small>XP</small>
                </span>
                <span className="anc-meter" aria-hidden="true">
                  <i style={{ width: `${Math.round((ofWeek[turn]! / Math.max(1, most)) * 100)}%` }} />
                </span>
                <Chevron to="right" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Shelf title="Levels" players={players} columns={players[0]!.lifeSkills.map(({ id }) => ({ title: skillName(id), art: <SkillArt id={id} />, of: ({ lifeSkills }) => lifeSkills.find((skill) => skill.id === id)?.level ?? 1 }))} />
      <Shelf
        title="On the island"
        players={players}
        columns={[
          { title: "Active days", art: <Emblem><CorePixelIcon name="flame" scale={3} /></Emblem>, of: allDays },
          { title: "Skills found", art: <Emblem>{PICTURES.skills}</Emblem>, of: ({ skills }) => skills },
          { title: "Maps seen", art: <Emblem>{PICTURES.maps}</Emblem>, of: ({ maps }) => maps },
          { title: "Caught", art: <Emblem>{PICTURES.caught}</Emblem>, of: ({ caught }) => caught },
          { title: "Hatched", art: <Emblem>{PICTURES.bred}</Emblem>, of: ({ bred }) => bred },
          { title: "PvP wins", art: <Emblem>{PICTURES.wins}</Emblem>, of: ({ wins }) => wins },
        ]}
      />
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
