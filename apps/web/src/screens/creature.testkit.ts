// MADE-UP TEST CONTENT for the tests of the creature pages, in the shape the server sends.
import type { OwnCreature, OwnPart } from "./CreatureLook";

export const madeUpPart = (name: OwnPart["part"], details: Partial<OwnPart> = {}): OwnPart => ({
  part: name,
  skillId: `made-up-${name}`,
  skill: { name: `Made-up ${name} skill`, target: "oneEnemy", effects: [{ effect: "strike", strength: 30 }] },
  ex: false,
  exPoints: 0,
  exPointsNeeded: 100,
  ...details,
});

export const madeUpParts = (details: Partial<Record<OwnPart["part"], Partial<OwnPart>>> = {}): OwnPart[] =>
  (["crown", "eyes", "arms", "mantle", "tail"] as const).map((name) => madeUpPart(name, details[name]));

export const madeUpCreature: Extract<OwnCreature, { readable: true }> = {
  id: "creature-1" as OwnCreature["id"],
  origin: "captured",
  readable: true,
  classId: "emberoth",
  className: "Emberoth",
  matchingParts: 4,
  purity: 0.8,
  stats: { health: 110, attack: 10, defense: 10.35, speed: 20, luck: 0.1 },
  teamHealingShare: 0,
  locked: null,
  teamPosition: null,
  parts: madeUpParts(),
};

/** The same creature under another name, with the place in the team the server gave it. */
export const called = (name: string, teamPosition: number | null, more: Partial<OwnCreature> = {}): OwnCreature =>
  ({ ...madeUpCreature, id: `creature-${name}` as OwnCreature["id"], name, teamPosition, ...more }) as OwnCreature;
