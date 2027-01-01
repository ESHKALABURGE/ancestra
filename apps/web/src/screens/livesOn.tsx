import { useQuery } from "convex/react";
import { createContext, useContext, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { ClassEmblemIcon, getClassMeta, isCreatureClassId } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { MiniCard } from "./MiniCard";
import { cardLabel, cardWords, seenCard, type CardFacts, type SkillBook } from "./skillCardOf";
import type { WorldMapData } from "./WorldMapCard";

// Which skills live on a map, and on which maps a skill lives. The server says it of the common and uncommon ones only,
// and names only those the player has discovered (convex/walk.ts). Of a rare one nothing is said, here or there.

type MapEntry = WorldMapData["regions"][number]["maps"][number];
/** One map of the world. */
export interface MapPlace {
  regionId: string;
  map: Cell;
}

const CELLS = Array.from({ length: WORLD_SIZE.maps ** 2 }, (_, place) => ({ x: place % WORLD_SIZE.maps, y: Math.floor(place / WORLD_SIZE.maps) }));
const nameOf = (map: Cell) => `${map.x + 1}, ${map.y + 1}`;

/** Under the maps of a region: the skills that live on the one that was pressed. Those not discovered stay dark. */
export function LivesHere({ entry, book }: { entry: MapEntry; book?: SkillBook | null }) {
  const [read, setRead] = useState<string | null>(null);
  const { found = [], notFound = [] } = entry.lives ?? {};
  if (!book || found.length + notFound.length === 0) return null;
  const cards = found.flatMap((id) => {
    const one = book.discovered.find(({ skillId }) => skillId === id);
    return one ? [seenCard(one)] : [];
  });
  const card = cards.find(({ part }) => part.skillId === read);
  return (
    <section className="anc-lives" aria-label={`Lives on map ${nameOf(entry.map)}`}>
      <h4>Lives on map {nameOf(entry.map)}</h4>
      <p role="status">
        {card ? (
          <>
            <b>{card.name}.</b> {card.full}
          </>
        ) : (
          "Press a card to read it, or another map to see what lives there."
        )}
      </p>
      <div className="anc-lives__row">
        {cards.map((one) => (
          <button
            key={one.part.skillId}
            type="button"
            className={cx("anc-minibtn", one === card && "anc-minibtn--on")}
            aria-pressed={one === card}
            aria-label={`${cardLabel(one, one.part.ex)}. ${cardWords(one)}`}
            onClick={() => setRead(one === card ? null : one.part.skillId)}
          >
            <MiniCard art={one.art} name={one.name} facts={one.facts} cost={one.cost} level={one.level} ex={one.part.ex} target={one.part.skill?.target} />
          </button>
        ))}
        {notFound.map((classId, place) => (
          <span key={place} className="anc-lives__dark" role="img" aria-label={`A skill of ${getClassMeta(classId).name} you have not found yet`}>
            {isCreatureClassId(classId) && <ClassEmblemIcon classId={classId} size={34} />}
          </span>
        ))}
      </div>
    </section>
  );
}

/** Opens the world map on one map. Missing where there is no game around it. */
export const OpenMap = createContext<((place: MapPlace) => void) | null>(null);

/** On the page of a card: the maps it lives on, lit on a small map of each region. Nothing for a rare one. */
export function LivesOn({ card }: { card?: Pick<CardFacts, "part" | "rare"> }) {
  const world = useQuery(api.walk.worldMap);
  return world && card ? <LivesOnView card={card} world={world} /> : null;
}

export function LivesOnView({ card, world }: { card: Pick<CardFacts, "part" | "rare">; world: WorldMapData }) {
  const openMap = useContext(OpenMap);
  if (card.rare) return null;
  const regions = world.regions
    .map((region) => ({ ...region, maps: region.maps.filter(({ lives }) => lives?.found.includes(card.part.skillId)) }))
    .filter(({ maps }) => maps.length > 0);
  if (regions.length === 0) return <p className="anc-quiet">Lives on no map you can go to yet.</p>;
  return (
    <div className="anc-liveson">
      <b>Lives on</b>
      {regions.map(({ id, label, maps }) => (
        <button key={id} type="button" disabled={!openMap} aria-label={`${label}, map ${maps.map(({ map }) => nameOf(map)).join(" and ")}. Show on the map`} onClick={() => openMap?.({ regionId: id, map: maps[0]!.map })}>
          <span className="anc-liveson__maps" aria-hidden="true">
            {CELLS.map((cell) => (
              <i key={nameOf(cell)} data-lit={maps.some(({ map }) => sameCell(map, cell)) || undefined} />
            ))}
          </span>
          {label}
        </button>
      ))}
    </div>
  );
}
