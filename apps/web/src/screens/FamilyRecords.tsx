import { useAction as useServerAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { Button, Chevron, Loading, PixelIcon, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { PixelEgg } from "./BreedingScreen";
import { ClassFigure } from "./ClassFigure";
import { CorePixelIcon } from "./coreScreenStyles";
import { FamilyRecordsStyles } from "./familyRecordsStyles";
import { PlayerFace } from "./PlayerFace";
import { skillName } from "./skillNames";
import { SkillPicture } from "./SkillPicture";
import { useSending } from "./useSending";
import { PLAYER_SPRITE_SRC } from "./worldScreenStyles";

export type FamilyRecord = NonNullable<FunctionReturnType<typeof api.familyRecords.all>>[number];
type RecordId = FamilyRecord["id"];

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const plain = (value: number) => String(value);
const days = (value: number) => (value === 1 ? "1 day" : `${value} days`);

interface About {
  title: string;
  /** What is counted, where the title could be read in more than one way. */
  note?: string;
  picture: ReactNode;
  says: (value: number) => string;
}

/** The records there is one of, in the order they are shown. */
const REAL_LIFE = {
  kmInAWeek: { title: "Most km in a week", note: "Runs that name a distance", picture: <SkillPicture id="running" />, says: (km) => `${km} km` },
  daysInARow: { title: "Most days in a row", note: "Something every day", picture: <CorePixelIcon name="flame" scale={3} />, says: days },
  firsts: { title: "Most quests done", picture: <CorePixelIcon name="scroll" scale={3} />, says: plain },
} satisfies Partial<Record<RecordId, About>>;

const ISLAND = {
  caught: { title: "Most creatures caught", picture: <ClassFigure classId="emberoth" name="" still />, says: plain },
  bred: { title: "Most eggs hatched", picture: <PixelEgg hatched />, says: plain },
  maps: { title: "Most maps seen", picture: <img className="anc-rec__walker" src={picture(PLAYER_SPRITE_SRC)} alt="" />, says: plain },
  wins: { title: "Most PvP wins", picture: <PixelIcon name="pvp" scale={3} />, says: plain },
  firstBoss: { title: "First to beat a boss", picture: <PixelIcon name="crown" scale={3} />, says: (moment) => date.format(moment) },
} satisfies Partial<Record<RecordId, About>>;

const names = new Intl.ListFormat("en-GB");
/** "Alder", "You", "Alder and Birch". */
export const holderWords = (holders: FamilyRecord["holders"]) => names.format(holders.map(({ name, you }) => (you ? "You" : name)));

/** Who holds a record, with their faces. `turnOf` gives each player the colour they have everywhere. */
function Holders({ holders, turnOf }: { holders: FamilyRecord["holders"]; turnOf: (id: string) => number }) {
  if (holders.length === 0) return <span className="anc-rec__nobody">Nobody yet</span>;
  return (
    <span className="anc-rec__who">
      <span className="anc-rec__faces">
        {holders.map(({ id, name }) => (
          <PlayerFace key={id} name={name} turn={turnOf(id)} />
        ))}
      </span>
      <span className="anc-rec__names">{holderWords(holders)}</span>
    </span>
  );
}

/** One record on a plate of its own. */
function Plate({ record, about: { title, note, picture, says }, turnOf }: { record: FamilyRecord; about: About; turnOf: (id: string) => number }) {
  return (
    <li className={cx("anc-rec", record.value === null && "anc-rec--open")}>
      <span className="anc-medal anc-rec__emblem" aria-hidden="true">
        <span className="anc-medal__in">{picture}</span>
      </span>
      <h3>
        {title}
        {note && <small>{note}</small>}
      </h3>
      {record.value !== null && <b className="anc-rec__value">{says(record.value)}</b>}
      <Holders holders={record.holders} turnOf={turnOf} />
      {record.yours !== undefined && <span className="anc-rec__yours">You: {says(record.yours)}</span>}
    </li>
  );
}

/** One number of one skill: who has it, and quietly your own. */
function Cell({ record, says, turnOf }: { record: FamilyRecord | undefined; says: (value: number) => string; turnOf: (id: string) => number }) {
  if (!record || record.value === null) {
    return (
      <span className="anc-rec-cell anc-rec__nobody">
        <span aria-hidden="true">·</span>
        <span className="anc-sr-only">Nobody yet</span>
      </span>
    );
  }
  return (
    <span className="anc-rec-cell">
      <span className="anc-rec__faces">
        {record.holders.map(({ id, name }) => (
          <PlayerFace key={id} name={name} turn={turnOf(id)} />
        ))}
      </span>
      <span>
        <b>{says(record.value)}</b>
        <span className="anc-rec__names">{holderWords(record.holders)}</span>
        {record.yours !== undefined && <span className="anc-rec__yours">You: {record.yours}</span>}
      </span>
    </span>
  );
}

export interface FamilyRecordsViewProps {
  records: readonly FamilyRecord[];
  /** The players in the order the Feed shows them, for the colour of their faces. */
  people: readonly { id: string }[];
  onBack: () => void;
}

/** Who holds which record. It says nothing about anybody who holds none, except your own number to yourself. */
export function FamilyRecordsView({ records, people, onBack }: FamilyRecordsViewProps) {
  const turnOf = (id: string) => Math.max(0, people.findIndex((one) => one.id === id));
  const find = (id: RecordId, skill?: LifeSkillId) => records.find((one) => one.id === id && one.lifeSkillId === skill);
  const plates = (all: Partial<Record<RecordId, About>>) =>
    Object.entries(all).map(([id, about]) => {
      const record = find(id as RecordId);
      return record && <Plate key={id} record={record} about={about} turnOf={turnOf} />;
    });
  return (
    <div className="anc-pn anc-recs">
      <FamilyRecordsStyles />
      <button type="button" className="anc-round anc-recs__back" aria-label="Back" onClick={onBack}>
        <Chevron to="left" />
      </button>
      <h2 className="anc-orn">Real life</h2>
      <ul className="anc-recs__plates anc-recs__plates--three">{plates(REAL_LIFE)}</ul>
      <ul className="anc-recs__skills">
        <li className="anc-recs__heads" aria-hidden="true">
          <span />
          <span>Most days in a month</span>
          <span>Highest level</span>
        </li>
        {LIFE_SKILL_IDS.map((id) => (
          <li key={id} aria-label={`${skillName(id)}: most days in a month, highest level`}>
            <span className="anc-recs__skill">
              <span className="anc-medal" aria-hidden="true">
                <span className="anc-medal__in">
                  <SkillPicture id={id} />
                </span>
              </span>
              <span className="anc-recs__skill-name">{skillName(id)}</span>
            </span>
            <Cell record={find("daysInAMonth", id)} says={days} turnOf={turnOf} />
            <Cell record={find("level", id)} says={(level) => `Level ${level}`} turnOf={turnOf} />
          </li>
        ))}
      </ul>
      <h2 className="anc-orn">On the island</h2>
      <ul className="anc-recs__plates anc-recs__plates--five">{plates(ISLAND)}</ul>
    </div>
  );
}

/** The last answer and whose it is, shown at once when the page is opened again while a new one is on its way. */
let lastSeen: { by: string; records: readonly FamilyRecord[] } | null = null;

/** The family records. They are asked for once when the page opens, not followed live: that would count again at every log. */
export function FamilyRecords({ onBack }: { onBack: () => void }) {
  const ask = useServerAction(api.familyRecords.all);
  const people = useQuery(api.feed.people);
  const { message, sending, send } = useSending();
  const [records, setRecords] = useState<readonly FamilyRecord[] | null>(null);
  const load = () =>
    send(async () => {
      const found = await ask({});
      if (!found) throw new ConvexError("Please sign in again.");
      setRecords(found);
    });
  // Once, when the page opens.
  useEffect(load, []);
  const me = people?.[0]?.id;
  if (records && me) lastSeen = { by: me, records };
  const shown = records ?? (lastSeen?.by === me ? lastSeen?.records : null);
  if (shown && people) return <FamilyRecordsView records={shown} people={people} onBack={onBack} />;
  if (sending || !message) return <Loading />;
  return (
    <div className="anc-pn anc-note">
      <p>{message}</p>
      <Button onClick={load}>Try again</Button>
    </div>
  );
}
