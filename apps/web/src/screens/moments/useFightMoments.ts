// The moments of a fight and of a match: what was discovered in it, the win, and the skills that became EX. The words,
// the numbers and the catching are on the screen of the fight (BattleScreen.tsx, PvpMatch.tsx), under these.
import { useEffect, useRef } from "react";
import { isUndiscoveredSkillCard, type CreatureSpritePart } from "../../ui-kit";
import { shortName } from "../CreatureLook";
import { fightCardOf, type Fighter } from "../FightStage";
import { celebrate, fightGoesOn, noteFirstWin, takeFirstWin, type SkillShown, type Star } from "./moments";

interface Fought extends Pick<Fighter, "id" | "classId" | "className" | "skills"> {
  name?: string;
  side: string;
}
interface FightMoments {
  fightId: string | null;
  /** The fight goes on, or its last move is still to be seen. */
  live: boolean;
  /** A move is still being played. */
  playing: boolean;
  won: boolean;
  creatures: readonly Fought[];
  /** The side of whoever watches. */
  mine: string;
  partsOf: (creature: never) => readonly CreatureSpritePart[];
  /** The one that is the boss, in a boss fight. */
  bossId?: string | null;
  exAwards?: readonly { creatureId: string; skillId: string; becameEx: boolean }[];
  /** The other player, in a match. */
  against?: string;
}

/** A skill as its card shows it, or null for one nobody has seen. */
function skillShown(card: Fought["skills"][number] | undefined, classId: string): SkillShown | null {
  if (!card || card.hidden || isUndiscoveredSkillCard(card)) return null;
  const { name, look, level } = fightCardOf(card, classId);
  return { name, art: look.artUrl ?? null, level };
}

export function useFightMoments(fight: FightMoments): void {
  const now = useRef(fight);
  now.current = fight;
  const { fightId, live, playing, won, creatures } = fight;

  // While it goes on nothing big comes over it.
  useEffect(() => {
    if (!live) return;
    noteFirstWin(false);
    return fightGoesOn();
  }, [live, fightId]);

  /** The cards that were a "?" when they were last looked at. */
  const unknown = useRef<{ fight: string | null; cards: ReadonlySet<string> }>({ fight: null, cards: new Set() });
  const hiddenKey = creatures.flatMap((creature) => creature.skills.flatMap((card, place) => (skillShown(card, creature.classId) ? [] : [`${creature.id}/${place}`]))).join(" ");
  // The last fight that was seen going on. One that is opened again when it is over is not won a second time.
  const watched = useRef<string | null>(null);
  useEffect(() => {
    if (live) watched.current = fightId;
  }, [live, fightId]);

  useEffect(() => {
    const { creatures: all, mine, partsOf, bossId, exAwards = [], against } = now.current;
    if (live || !won || fightId === null || watched.current !== fightId) return;
    watched.current = null;
    const star = (creature: Fought): Star => ({ classId: creature.classId, parts: partsOf(creature as never), name: shortName(creature) });
    const team = all.filter(({ side }) => side === mine).map(star);
    const boss = all.find(({ id }) => id === bossId);
    if (against !== undefined) celebrate({ kind: "match", team, against });
    else if (boss && takeFirstWin()) celebrate({ kind: "boss", boss: star(boss) });
    else celebrate({ kind: "win", team });
    for (const award of exAwards) {
      const owner = award.becameEx && all.find(({ id }) => id === award.creatureId);
      const skill = owner && skillShown(owner.skills.find((card) => "skillId" in card && card.skillId === award.skillId), owner.classId);
      if (owner && skill) celebrate({ kind: "ex", skill, creature: shortName(owner) });
    }
  }, [live, won, fightId]);

  // After the win, so that what was discovered with the last blow is told after it. During the fight it is told once the
  // move that showed it has been played.
  useEffect(() => {
    if (playing) return;
    const before = unknown.current;
    const cards = new Set(hiddenKey.split(" ").filter(Boolean));
    unknown.current = { fight: fightId, cards };
    if (before.fight !== fightId) return;
    const fresh = now.current.creatures.flatMap((creature) =>
      creature.skills.flatMap((card, place) => (before.cards.has(`${creature.id}/${place}`) && !cards.has(`${creature.id}/${place}`) ? [skillShown(card, creature.classId)!] : [])),
    );
    const skills = fresh.filter((skill, place) => fresh.findIndex(({ name }) => name === skill.name) === place);
    if (skills.length > 0) celebrate({ kind: "discovery", skills });
  }, [hiddenKey, fightId, playing]);
}
