import { useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { api } from "../../../../../convex/_generated/api";
import { celebratedTournaments } from "../keptIds";
import { useTournamentCall } from "../useTournamentCheck";
import { regionTerrainImageSrc } from "../WorldMapCard";
import { resolveBiomeId } from "../worldScreenStyles";
import { celebrate, noteFirstWin } from "./moments";

/** What was told since the game was opened. An entry that is removed and logged again opens nothing new. */
const told = new Set<string>();

/**
 * Watches what the server says is open, and celebrates what opens while the player is there: what the total level gives,
 * and a region once everything it asks for is done. What was open already is no news. `player` is who plays.
 */
export function Openings({ player }: { player: string }) {
  const unlocks = useQuery(api.unlocks.list)?.unlocks;
  const regions = useQuery(api.walk.worldMap)?.regions;

  const beaten = regions?.filter(({ gate }) => gate?.bossBeaten).length;
  const beatenBefore = useRef(beaten);
  // Before the effects of the fight, which asks for it as soon as it is over.
  useLayoutEffect(() => {
    if (beaten !== undefined && beatenBefore.current !== undefined && beaten > beatenBefore.current) noteFirstWin(true);
    if (beaten !== undefined) beatenBefore.current = beaten;
  }, [beaten]);

  const shut = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!unlocks || !regions) return;
    // A region opens with its level and its boss, so its level alone is not told.
    const things = [
      ...unlocks.filter(({ id }) => !regions.some((region) => region.id === id)).map(({ id, name, reached }) => ({ id, name, open: reached, painting: undefined })),
      // One that the player closed to themself opens again by the clock. That is on the map, and nothing to celebrate.
      ...regions.map(({ id, label, cell, open, closedUntil }) => ({ id, name: label, open: open || closedUntil !== null, painting: regionTerrainImageSrc(resolveBiomeId({ regionId: id, regionLabel: label, regionCell: cell })) })),
    ];
    const before = shut.current;
    shut.current = new Set(things.filter(({ open }) => !open).map(({ id }) => id));
    for (const { id, name, open, painting } of things) {
      const key = `${player}/${id}`;
      if (!open || !before?.has(id) || told.has(key)) continue;
      told.add(key);
      celebrate({ kind: "opens", id, name, painting });
    }
  }, [unlocks, regions, player]);
  return null;
}

/** A tournament that ended longer ago than this is no news, also on a new phone. */
const NEWS_FOR = 3 * 24 * 60 * 60 * 1000;

/** On the PvP pages: the champion of the last tournament is told so, once. */
export function Champion({ player }: { player: string }) {
  const last = useTournamentCall(true);
  const id = last?.champion?.displayName === player && last.finishedAt !== null && Date.now() - last.finishedAt < NEWS_FOR ? last.tournamentId : null;
  useEffect(() => {
    if (id === null || celebratedTournaments.ids().includes(id)) return;
    if (celebrate({ kind: "champion", name: player })) celebratedTournaments.add(id);
  }, [id, player]);
  return null;
}
