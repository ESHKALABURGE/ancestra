import type { CreatureSkill, SkillEffect } from "../../packages/contracts/src/index.ts";
import { allSkills, places, withUltras, type Candidate, type Practice } from "./candidate";
import { kindOf } from "./effectsHappen";
import { ULTRA_CLASS_ID } from "../../packages/game-rules/src/creature/rare-parts";
import { LIMITS } from "./limits";
import type { Finding, RuleName } from "./rules";

/** The rules for skills, from content/classes/README.md, docs/design/creatures.md and docs/design/season-seed.md. */
export function skillFindings(world: Candidate, practice: Practice): Finding[] {
  const skills = withUltras(world);
  const old = withUltras(practice);
  const findings: Finding[] = [];
  const say = (rule: RuleName, detail: string) => findings.push({ rule, detail });
  const each = (rule: RuleName, wrong: (skill: CreatureSkill) => string | false | undefined) => {
    for (const skill of skills) {
      const detail = wrong(skill);
      if (detail) say(rule, `${skill.id}: ${detail}`);
    }
  };

  const fixed = ({ classes }: Pick<Practice, "classes">) =>
    JSON.stringify(classes.map(({ id, name, theme, bonus }) => [id, name, theme, Object.entries(bonus).sort()]).sort());
  if (fixed(world) !== fixed(practice)) say("classes-same", "a class is missing, new, or has another name, theme or bonus");

  for (const { one, part, skills: here } of places(world)) {
    const levels = here.map(({ tier }) => tier).sort().join();
    if (levels !== "1,1,2,3") say("skill-spread", `${one.id} ${part}: its levels are ${levels}, not 1,1,2,3`);
  }
  each("skill-spread", ({ tier, rare }) => rare !== (tier === 3) && "a skill is rare when its level is 3, and only then");

  for (const what of ["id", "name", "originStory", "description"] as const) {
    const plain = (skill: CreatureSkill) => skill[what]?.trim().toLowerCase();
    const seen = new Set(old.map(plain));
    each("skills-new", (skill) => {
      const text = plain(skill);
      if (text === undefined) return false;
      const taken = seen.has(text);
      seen.add(text);
      return taken && `its ${what} is a practice skill's or another skill's`;
    });
  }

  const does = new Map<string, string>();
  each("skill-twins", (skill) => {
    const what = [skill.target, ...skill.effects.map(kindOf).sort()].join(" ");
    const twin = does.get(what);
    does.set(what, skill.id);
    return twin && `it does the same as ${twin} (${what})`;
  });

  each("burn-and-poison", ({ classId, effects, exEffects }) => {
    // An ultra skill is of no class.
    if (classId === ULTRA_CLASS_ID) return false;
    const wanted = { emberoth: "burn", noctharn: "poison" }[classId];
    return [...effects, ...exEffects].some((effect) => effect.effect === "damageOverTime" && effect.kind !== wanted) && `its damage over time has to be ${wanted ?? "neither burn nor poison"}`;
  });

  each("ex-same", ({ effects, exEffects }) => {
    const { lost } = extensions(effects, exEffects);
    return lost.length > 0 && `EX loses or weakens ${lost.join(", ")}`;
  });
  each("ex-common", ({ tier, effects, exEffects }) => tier === 1 && commonExProblem(effects, exEffects));
  each("ex-uncommon", ({ tier, effects, exEffects }) => tier === 2 && uncommonExProblem(effects, exEffects));
  const extras = new Map<string, string>();
  each("ex-rare", ({ id, classId, rare, effects, exEffects }) => {
    if (!rare) return false;
    const { added } = extensions(effects, exEffects);
    const taken = added.map((kind) => extras.get(`${classId} ${kind}`)).find(Boolean);
    for (const kind of added) extras.set(`${classId} ${kind}`, id);
    if (added.length === 0) return "EX adds no kind of effect it did not have";
    return taken && `EX adds the same effect as that of ${taken}`;
  });
  each("ex-words", ({ rare, tier, effects, exEffects, exDescription = "" }) => {
    if (tier === 1 && !rare) return false;
    const { added, grown } = extensions(effects, exEffects);
    const wanted: [string, RegExp][] = [
      ...added.map((kind): [string, RegExp] => [kind, KIND_WORDS[kind]]),
      ...(grown.some(({ number }) => number === "turns") ? [["longer", /\b(longer|lasts?|lasting|stays?|keeps?|another round|one more round)\b/i] as [string, RegExp]] : []),
    ];
    const unsaid = wanted.filter(([, words]) => !words.test(exDescription)).map(([kind]) => kind);
    return unsaid.length > 0 && `its EX description does not say what it adds: ${unsaid.join(", ")}`;
  });

  each("combos", ({ id, classId, part, strongerIf }) => {
    if (!strongerIf) return false;
    const setsItOff = skills.some((other) => other.id !== id && (other.classId === classId || classId === ULTRA_CLASS_ID) && other.part !== part && other.effects.some((effect) => kindOf(effect) === strongerIf.has));
    return !setsItOff && `no other skill of its class, on another part, gives ${strongerIf.has}`;
  });

  const wide = allSkills(world).filter(({ rare, target }) => rare && ["allEnemies", "allAllies"].includes(target)).length;
  if (wide < LIMITS.leastRareOnWholeTeam) say("rare-special", `${wide} rare skills reach a whole team, and at least ${LIMITS.leastRareOnWholeTeam} should`);

  each("words", ({ name, description = "", exDescription = "", originStory = "", strongerIf }) => {
    if (!name.trim() || !description.trim() || !exDescription.trim() || !originStory.trim()) return "a name, description, EX description or story is missing";
    if (/\d/.test(name + description + exDescription + originStory)) return "its words hold a number";
    if (/[—<>{}]/.test(name + description + exDescription + originStory)) return "its words hold a sign they may not";
    const { mostSentences, mostLetters } = LIMITS.story;
    if ((originStory.match(/[.!?](\s|$)/g) ?? []).length > mostSentences || originStory.length > mostLetters) return "its story is too long";
    return strongerIf && !/\b(if|already|while|when|from hiding)\b/i.test(description) && "its description does not say its combo";
  });

  const ordinary = new Map(old.filter(({ rare }) => !rare).map((skill) => [skill.id, skill]));
  const used = new Set<string>();
  each("ordinary-parts", ({ rare, artAssetKey, classId, part }) => {
    if (rare) return false;
    const picture = ordinary.get(artAssetKey ?? "");
    if (!picture) return "its body part is not one of the ordinary ones";
    if (used.has(picture.id)) return "its body part is used twice";
    used.add(picture.id);
    return (picture.classId !== classId || picture.part !== part) && "its body part is of another class or place on the body";
  });

  each("picture-names", ({ rarePictures }) => Object.values(rarePictures ?? {}).some((name) => !saysNothing(name)) && PICTURE_NAME);

  const described = new Map(Object.entries(world.pictureDescriptions));
  const [least, most] = LIMITS.pictureDescription;
  const own = world.bosses.flatMap(({ ownSkills }) => ownSkills);
  const wanted = [...skills.map(({ id }) => id), ...own.map(({ id }) => id), world.bosses[0]?.id ?? "the boss"];
  for (const id of wanted) {
    const text = described.get(id);
    if (typeof text !== "string" || text.trim().length < least || text.length > most) say("picture-descriptions", `${id}: its picture description should have ${least} to ${most} letters`);
  }
  for (const id of described.keys()) if (!wanted.includes(id)) say("picture-descriptions", `${id}: there is no such skill, and it is not the first boss`);
  return findings;
}

export const PICTURE_NAME = 'a picture name must be "p" and then at least eight random letters a to f and digits';
export const saysNothing = (name: string): boolean => /^[0-9a-f]{8,}$/.test(name.replace(/^p-?/, "").replaceAll("-", ""));

/** Words a description can name each kind of effect with. */
export const KIND_WORDS: Record<string, RegExp> = {
  strike: /\b(hits?|strikes?|blows?)\b/i,
  sweep: /\b(hits?|sweeps?|strikes?)\b/i,
  flurry: /\b(hits?|strikes?|blows?)\b/i,
  heal: /\bheal/i,
  recovery: /\b(heal|recover|mend)/i,
  shield: /\bshield/i,
  burn: /\bburn/i,
  poison: /\bpoison/i,
  damageOverTime: /\b(thorns?|hurts?|bleeds?|each round|every round)\b/i,
  stun: /\bstun/i,
  provoke: /\b(taunt|provoke|draws?|attack it|aim at it)/i,
  speedUp: /\b(fast|speed|quick|swift)/i,
  speedDown: /\bslow/i,
  empower: /\b(stronger|harder|empower)/i,
  expose: /\b(expos|weak|more damage|hurts? more)/i,
  invisible: /\b(hid|invisible|unseen)/i,
  cleanse: /\b(clean|clear|cure|wash)/i,
  mana: /\bmana\b/i,
};

/** The biggest an EX number of a common or uncommon skill may be. */
export const mostGrown = (strength: number): number => Math.max(strength + 1, Math.floor(strength * LIMITS.exNumberTimes + 1e-9));
/** Mana is counted one by one, so there a bigger number is never a small one. */
const grewTooMuch = (grown: readonly Grown[]) =>
  grown.filter(({ kind, number, before, after }) => number === "strength" && (kind === "mana" || after > mostGrown(before))).map(({ kind }) => kind);

function commonExProblem(effects: readonly SkillEffect[], exEffects: readonly SkillEffect[]): string | false {
  const { added, grown } = extensions(effects, exEffects);
  const other = [...added, ...grown.filter(({ number }) => number !== "strength").map(({ kind }) => kind)];
  if (other.length > 0) return `EX may only make its numbers bigger, and changes ${other.join(", ")} in another way`;
  if (grown.length === 0) return "EX makes no number bigger";
  const tooMuch = grewTooMuch(grown);
  return tooMuch.length > 0 && `EX makes ${tooMuch.join(", ")} grow too much`;
}

function uncommonExProblem(effects: readonly SkillEffect[], exEffects: readonly SkillEffect[]): string | false {
  const { added, grown } = extensions(effects, exEffects);
  const tooMuch = grewTooMuch(grown);
  if (tooMuch.length > 0) return `EX makes ${tooMuch.join(", ")} grow too much`;
  const other = grown.filter(({ number }) => number !== "strength");
  const extras = [...added, ...other.map(({ kind, number }) => `${number} of ${kind}`)];
  if (extras.length !== 1) return `EX gives ${extras.length} extras (${extras.join(", ")}), and should give one`;
  const { rounds, mana, percent, percentRounds } = LIMITS.exSmallExtra;
  const [longer] = other;
  if (longer) return !(longer.number === "turns" && longer.after - longer.before === rounds) && `EX makes ${extras[0]} grow, and only ${rounds} more round is a small extra`;
  const extra = exEffects.find((effect) => kindOf(effect) === added[0])!;
  const small =
    extra.effect === "cleanse" ||
    (extra.effect === "mana" && extra.strength <= mana) ||
    ((extra.effect === "speed" || extra.effect === "empowerExpose") && extra.strength <= percent && extra.turns <= percentRounds);
  return !small && `EX adds ${added[0]}, which is not a small extra`;
}

/** One number of an effect that EX makes bigger. */
interface Grown {
  kind: string;
  number: "strength" | "turns" | "hits";
  before: number;
  after: number;
}

/** What EX adds, makes bigger, and wrongly loses or makes smaller, told by the effects on a skill. */
export function extensions(effects: readonly SkillEffect[], exEffects: readonly SkillEffect[]) {
  const byKind = (list: readonly SkillEffect[]) => new Map(list.map((effect) => [kindOf(effect), effect as unknown as Record<string, number>]));
  const [normal, ex] = [byKind(effects), byKind(exEffects)];
  const numbers = ["strength", "turns", "hits"] as const;
  const kinds = [...normal.keys()];
  const both = kinds
    .filter((kind) => ex.has(kind))
    .flatMap((kind) => numbers.filter((number) => normal.get(kind)![number] !== undefined).map((number): Grown => ({ kind, number, before: normal.get(kind)![number], after: ex.get(kind)![number] })));
  return {
    added: [...ex.keys()].filter((kind) => !normal.has(kind)),
    grown: both.filter(({ before, after }) => after > before),
    lost: kinds.filter((kind) => !ex.has(kind) || both.some((one) => one.kind === kind && one.after < one.before)),
  };
}
