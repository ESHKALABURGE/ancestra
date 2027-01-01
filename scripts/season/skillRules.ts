import type { CreatureSkill, SkillEffect } from "../../packages/contracts/src/index.ts";
import { allSkills, places, type Candidate, type Practice } from "./candidate";
import { kindOf } from "./effectsHappen";
import { LIMITS } from "./limits";
import type { Finding, RuleName } from "./rules";

/** The rules for skills, from content/classes/README.md, docs/design/creatures.md and docs/design/season-seed.md. */
export function skillFindings(world: Candidate, practice: Practice): Finding[] {
  const skills = allSkills(world);
  const old = allSkills(practice);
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
    if (levels !== "1,1,2,2,3") say("skill-spread", `${one.id} ${part}: its levels are ${levels}, not 1,1,2,2,3`);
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
    const wanted = { emberoth: "burn", noctharn: "poison" }[classId];
    return [...effects, ...exEffects].some((effect) => effect.effect === "damageOverTime" && effect.kind !== wanted) && `its damage over time has to be ${wanted ?? "neither burn nor poison"}`;
  });

  each("ex-extension", ({ effects, exEffects }) => {
    const { added, grown, lost } = extensions(effects, exEffects);
    if (lost.length > 0) return `EX loses or weakens ${lost.join(", ")}`;
    const changes = [...added, ...grown];
    return changes.length !== LIMITS.exExtensions && `EX changes ${changes.length} effects (${changes.join(", ")}), and should change ${LIMITS.exExtensions}`;
  });

  each("combos", ({ id, classId, part, strongerIf }) => {
    if (!strongerIf) return false;
    const setsItOff = skills.some((other) => other.id !== id && other.classId === classId && other.part !== part && other.effects.some((effect) => kindOf(effect) === strongerIf.has));
    return !setsItOff && `no other skill of its class, on another part, gives ${strongerIf.has}`;
  });

  const wide = skills.filter(({ rare, target }) => rare && ["allEnemies", "allAllies"].includes(target)).length;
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
  each("ordinary-pictures", ({ rare, artAssetKey, classId, part }) => {
    if (rare) return false;
    const picture = ordinary.get(artAssetKey ?? "");
    if (!picture) return "its picture is not one of the ordinary ones";
    if (used.has(picture.id)) return "its picture is used twice";
    used.add(picture.id);
    return (picture.classId !== classId || picture.part !== part) && "its picture is of another class or body part";
  });

  each("rare-picture-names", ({ rarePictures }) =>
    Object.values(rarePictures ?? {}).some((name) => !/^[0-9a-f]{8,}$/.test(name.replace(/^p-?/, "").replaceAll("-", ""))) &&
    'a picture name must be "p" and then at least eight random letters a to f and digits',
  );

  const described = new Map(Object.entries(world.pictureDescriptions));
  const [least, most] = LIMITS.pictureDescription;
  each("rare-picture-descriptions", ({ id, rare }) => {
    const text = described.get(id);
    if (!rare) return text !== undefined && "it is not rare, so it needs no picture description";
    return (typeof text !== "string" || text.trim().length < least || text.length > most) && `its picture description should have ${least} to ${most} letters`;
  });
  const known = new Set(skills.map(({ id }) => id));
  for (const id of described.keys()) if (!known.has(id)) say("rare-picture-descriptions", `${id}: there is no such skill`);
  return findings;
}

/** What EX adds, makes bigger, and wrongly loses or makes smaller, told by the effects on a skill. */
export function extensions(effects: readonly SkillEffect[], exEffects: readonly SkillEffect[]) {
  const byKind = (list: readonly SkillEffect[]) => new Map(list.map((effect) => [kindOf(effect), effect as unknown as Record<string, number>]));
  const [normal, ex] = [byKind(effects), byKind(exEffects)];
  const numbers = ["strength", "turns", "hits"];
  const compare = (kind: string, test: (before: number, after: number) => boolean) =>
    ex.has(kind) && numbers.some((name) => normal.get(kind)![name] !== undefined && test(normal.get(kind)![name], ex.get(kind)![name]));
  const kinds = [...normal.keys()];
  return {
    added: [...ex.keys()].filter((kind) => !normal.has(kind)),
    grown: kinds.filter((kind) => compare(kind, (before, after) => after > before)),
    lost: kinds.filter((kind) => !ex.has(kind) || compare(kind, (before, after) => after < before)),
  };
}
