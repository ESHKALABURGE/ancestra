import { useAction as useServerAction, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { Chevron, PixelIcon, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { ClassFigure } from "./ClassFigure";
import { CorePixelIcon } from "./coreScreenStyles";
import { FamilyRecordsStyles } from "./familyRecordsStyles";
import { Egg } from "./moments/MomentShapes";
import { PlayerFace } from "./PlayerFace";
import { skillName } from "./skillNames";
import { SkillPicture } from "./SkillPicture";
import { NotHereYet, useAskedOnce } from "./useAskedOnce";
import { PLAYER_SPRITE_SRC } from "./worldScreenStyles";

export type FamilyRecord = NonNullable<FunctionReturnType<typeof api.familyRecords.all>>[number];
type RecordId = FamilyRecord["id"];

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const plain = (value: number) => String(value);
const days = (value: number) => (value === 1 ? "1 day" : `${value} days`);

interface About {
  title: string;
  picture: ReactNode;
  says: (value: number) => string;
}

/** The records there is one of, in the order they are shown. */
const REAL_LIFE = {
  kmInAWeek: { title: "Most km in a week", picture: <SkillPicture id="running" />, says: (km) => `${km} km` },
  daysInARow: { title: "Most days in a row", picture: <CorePixelIcon name="flame" scale={3} />, says: days },
  firsts: { title: "Most quests done", picture: <CorePixelIcon name="scroll" scale={3} />, says: plain },
} satisfies Partial<Record<RecordId, About>>;

const ISLAND = {
  caught: { title: "Most creatures caught", picture: <ClassFigure classId="emberoth" name="" still />, says: plain },
  bred: { title: "Most eggs hatched", picture: <Egg cracked />, says: plain },
  maps: { title: "Most maps seen", picture: <img className="anc-rec__walker" src={picture(PLAYER_SPRITE_SRC)} alt="" />, says: plain },
  wins: { title: "Most PvP wins", picture: <PixelIcon name="pvp" scale={3} />, says: plain },
  firstBoss: { title: "First to beat a boss", picture: <PixelIcon name="crown" scale={3} />, says: (moment) => date.format(moment) },
} satisfies Partial<Record<RecordId, About>>;

const names = new Intl.ListFormat("en-GB");
/** "Alder", "You", "Alder and Birch". */
export const holderWords = (holders: FamilyRecord["holders"]) => names.format(holders.map(({ name, you }) => (you ? "You" : name)));

/** Who holds a record: their faces, and the name where there is one. Several are named to a screen reader only, where there is no room. */
function Holders({ holders, turnOf, narrow }: { holders: FamilyRecord["holders"]; turnOf: (id: string) => number; narrow?: boolean }) {
  if (holders.length === 0) return <span className="anc-rec__nobody">Nobody yet</span>;
  return (
    <span className="anc-rec__who">
      <span className="anc-rec__faces">
        {holders.map(({ id, name }) => (
          <PlayerFace key={id} name={name} turn={turnOf(id)} />
        ))}
      </span>
      <span className={narrow && holders.length > 1 ? "anc-sr-only" : "anc-rec__names"}>{holderWords(holders)}</span>
    </span>
  );
}

/** One record: its picture, what it is, how much, and who holds it. `narrow` is for six next to each other. */
function Plate({ record, about: { title, picture, says }, turnOf, narrow }: { record: FamilyRecord | undefined; about: About; turnOf: (id: string) => number; narrow?: boolean }) {
  const value = record?.value ?? null;
  return (
    <li className={cx("anc-rec", value === null && "anc-rec--open")}>
      <span className="anc-medal anc-rec__emblem" aria-hidden="true">
        <span className="anc-medal__in">{picture}</span>
      </span>
      <h3>{title}</h3>
      {value !== null && <b className="anc-rec__value">{says(value)}</b>}
      <Holders holders={value === null ? [] : (record?.holders ?? [])} turnOf={turnOf} narrow={narrow} />
    </li>
  );
}

export interface FamilyRecordsViewProps {
  records: readonly FamilyRecord[];
  /** The players in the order the Feed shows them, for the colour of their faces. */
  people: readonly { id: string }[];
  onBack?: () => void;
}

/** Who holds which record. It says nothing about anybody who holds none. */
export function FamilyRecordsView({ records, people, onBack }: FamilyRecordsViewProps) {
  const turnOf = (id: string) => Math.max(0, people.findIndex((one) => one.id === id));
  const find = (id: RecordId, skill?: LifeSkillId) => records.find((one) => one.id === id && one.lifeSkillId === skill);
  const plates = (all: Partial<Record<RecordId, About>>) =>
    Object.entries(all).map(([id, about]) => {
      const record = find(id as RecordId);
      return record && <Plate key={id} record={record} about={about} turnOf={turnOf} />;
    });
  const skills = (id: RecordId, says: (value: number) => string) => (
    <ul className="anc-recs__plates anc-recs__plates--six">
      {LIFE_SKILL_IDS.map((skill) => (
        <Plate key={skill} record={find(id, skill)} about={{ title: skillName(skill), picture: <SkillPicture id={skill} />, says }} turnOf={turnOf} narrow />
      ))}
    </ul>
  );
  return (
    <div className="anc-pn anc-recs">
      <FamilyRecordsStyles />
      {onBack && (
        <button type="button" className="anc-round anc-recs__back" aria-label="Back" onClick={onBack}>
          <Chevron to="left" />
        </button>
      )}
      <h2 className="anc-orn">Real life</h2>
      <ul className="anc-recs__plates anc-recs__plates--three">{plates(REAL_LIFE)}</ul>
      <h2 className="anc-orn">Highest level</h2>
      {skills("level", plain)}
      <h2 className="anc-orn">Most days in a month</h2>
      {skills("daysInAMonth", days)}
      <h2 className="anc-orn">On the island</h2>
      <ul className="anc-recs__plates anc-recs__plates--five">{plates(ISLAND)}</ul>
    </div>
  );
}

/** The family records, as a page of their own or as a tab of another page (without `onBack`). */
export function FamilyRecords({ onBack }: { onBack?: () => void }) {
  const ask = useServerAction(api.familyRecords.all);
  const people = useQuery(api.feed.people);
  const { shown, ...asked } = useAskedOnce<readonly FamilyRecord[]>("records", people?.[0]?.id, () => ask({}));
  if (shown && people) return <FamilyRecordsView records={shown} people={people} onBack={onBack} />;
  return <NotHereYet {...asked} />;
}
