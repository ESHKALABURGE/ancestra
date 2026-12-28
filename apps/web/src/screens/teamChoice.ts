import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { LARGEST_TEAM } from "../../../../packages/game-rules/src/battle/battle.ts";
import type { OwnCreature } from "./CreatureLook";
import { useSending } from "./useSending";

export const EMPTY_TEAM = "Your team is empty. Choose a creature that can fight before you walk on.";
export const ALL_LOCKED = "Your team is empty, and every creature you own is locked.";

/** The creatures in the team, first place first. The server says which they are and where each one sits. */
export const teamIn = (creatures: readonly OwnCreature[]) =>
  creatures.filter((creature) => creature.teamPosition !== null).sort((a, b) => (a.teamPosition ?? 0) - (b.teamPosition ?? 0));

/** The team to ask the server for when a creature's button is pressed: without it if it was in, with it last if not. */
export const teamAfterPress = (team: OwnCreature["id"][], pressed: OwnCreature["id"]) =>
  team.includes(pressed) ? team.filter((id) => id !== pressed) : [...team, pressed];

/** What a player can do with their creatures. Each press sends the whole new team, and the server decides. */
export function useCreatureChoices(creatures: readonly OwnCreature[]) {
  const chooseTeam = useMutation(api.team.choose);
  const rename = useMutation(api.creatures.rename);
  const { message, sending, send } = useSending();
  const team = teamIn(creatures);
  return {
    team,
    full: team.length >= LARGEST_TEAM,
    message,
    sending,
    toggle: (creature: OwnCreature, then?: () => void) => send(() => chooseTeam({ creatureIds: teamAfterPress(team.map(({ id }) => id), creature.id) }), undefined, then),
    name: (creature: OwnCreature, name: string) => send(() => rename({ creatureId: creature.id, name })),
  };
}
