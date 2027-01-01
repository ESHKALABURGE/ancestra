/**
 * Every rule a new world has to pass (#518), by the name the check gives when it fails. The names say nothing about
 * the world. What each rule is held against is in limits.ts, and where it comes from is in docs/process/season-session.md.
 */
export const RULES = {
  // What the server itself asks for (convex/sealedWorld.ts).
  "file-classes": "The classes and skills have the shape the game needs.",
  "file-ultras": "There are four ultra skills, one for each body part, in the shape the game needs.",
  "file-pictures": "Every skill names its pictures the way the server needs.",
  "file-regions": "The regions and maps have the shape the game needs.",
  "file-wild": "The wild creatures have the shape the game needs, and name only skills and classes that exist.",
  "file-boss": "Both bosses are written out in full and fit the public boss limits.",
  "content-check": "The world passes the same content check as the practice world.",

  // The skills.
  "classes-same": "The six classes keep their name, story and bonus.",
  "skill-spread": "Each body part of each class has two common skills, one uncommon one and one rare one.",
  "skills-new": "No skill has the id, name, story or description of a practice skill, or of another skill.",
  "skill-twins": "No two skills do the same thing.",
  "burn-and-poison": "Emberoth's damage over time is always burn, Noctharn's always poison, and nobody else's says either.",
  "ex-same": "EX is the same skill with something more, and nothing gets weaker or goes away.",
  "ex-common": "EX on a common skill only makes its numbers a little bigger.",
  "ex-uncommon": "EX on an uncommon skill gives it exactly one small extra, and its numbers grow only a little.",
  "ex-rare": "EX on a rare or ultra skill gives it an effect it did not have, and no two of a class get the same one.",
  "ex-words": "The EX description names the extra.",
  "combos": "Something in the same class, on another body part, can set off each combo.",
  "rare-special": "Most rare skills reach a whole team.",
  "words": "Every skill has a name, a description, an EX description and a story, written the way the rules say.",
  "ordinary-parts": "The ordinary skills use today's 72 ordinary body parts, each once, on its own class and body part.",
  "picture-names": "The names of the secret pictures say nothing, and no two are the same.",
  "picture-descriptions": "Each of the 96 skills, the ultra ones, the boss's own ones and the boss has a description of its picture.",
  "class-answers": "Each class has at least two uncommon skills of two kinds that answer a boss, and three classes can answer each thing a boss does.",

  // The maps.
  "regions-same": "The three regions keep their name, place, order and lock.",
  "map-drawing": "Every map is 15 by 15 tiles of the known types.",
  "map-reach": "Every entrance and the boss can be stood on, and every open tile can be walked to.",
  "map-edges": "The edges of two maps that touch match, with a way through.",
  "map-entrances": "The main entrance is the middle tile, and each side with a way in has one side entrance.",
  "map-walked": "The computer walked from the start to every open tile of the world.",
  "island": "The sea or a cliff is on every side of the island that leads nowhere.",
  "tile-types": "Each region uses only the tile types it has today.",
  "safe-path": "Nobody can walk to another region without risk, and each region has the safe path the rules give it.",
  "maps-new": "Every map differs enough from the practice map in its place.",
  "landmarks": "Each map has the right number of landmarks, of kinds that belong there, in places that suit them.",

  // The wild creatures and the boss.
  "wild-fixed": "Group sizes, sharpness, capture and EX of each region are as they are today.",
  "wild-classes": "All six classes live on land in every region, and only Thalune in shallow water.",
  "rare-places": "Each step of rare skills has one of each class: two steps in region 2, two in the locked region, and none in region 1.",
  "homes": "Every map is home to two classes, and the skills that have to be found each have one map of their region.",
  "favoured-class": "Region 2 favours one class, and no other region does.",
  "boss-place": "The boss is in region 2, close to the main entrance of its map, and its awakened version is in the locked region.",
  "boss-distance": "The boss is about as far from the start as today.",
  "boss-names": "The boss has a name and a line for its tile, and neither names a skill or says what it does.",
  "boss-pictures": "The boss has one secret picture for both fights, and each of its own skills has a card and an ordinary body part.",
  "boss-helpers": "The two helpers are of two classes, and carry the rare skills the rules allow.",
  "awakened-boss": "The awakened boss is the same boss with skills of its own.",
  "fights-a-day": "A day of walking gives about as many fights as today.",

  // What the fights show.
  "skills-work": "Every skill can be used, and all of its effects really happen.",
  "classes-even": "Each class wins about half of its fights in mixed teams.",
  "class-circle": "Three of one class beat three of the class they are strong against, but not always.",
  "level-strength": "Uncommon skills are a little stronger than common ones, and rare ones a little stronger again.",
  "skill-strength": "No single skill is far too strong or far too weak.",
  "ex-strength": "EX is slightly stronger, more so for a rarer skill, and never much.",
  "first-rares": "The six rare skills that open first in a region are about equally strong, and better than ordinary ones.",
  "starters": "The game can be played with a first creature of any class.",
  "boss-winnable": "A good team beats the boss about one time in three.",
  "awakened-winnable": "The awakened boss is harder than the first one, a late team can still beat it, and a middle team wins now and then.",
  "helper-rares": "No helper of the first boss carries one of the two strongest rare skills of its step.",
  "hidden-combinations": "There are a few hidden combinations, and they are strong but not too strong.",
  "strongest-team": "No team the computer tried wins almost always.",
} as const;
export type RuleName = keyof typeof RULES;

/** A broken rule. Only `rule` may ever be shown. `detail` tells the secret session what to repair. */
export interface Finding {
  rule: RuleName;
  detail: string;
}
