import type { CreatureSkill } from "../../packages/contracts/src/index.ts";
import { allSkills, type Candidate } from "./candidate";
import type { Play } from "./cores";
import { kindOf } from "./effectsHappen";
import { share } from "./fightRules";
import { LIMITS } from "./limits";
import type { Combination, Job } from "./measure";

// Looks for strong combinations in a finished world, so that the secret session does not have to guess (#518).
// It begins with every skill that hits harder when something is true, adds skills that make it true, and lets them fight.

/** How many of the possible ones are tried, and how many fights each gets. The best ones then get many more. */
const TRIED = 480;
const FIRST_FIGHTS = 60;
const BEST = 40;
const BEST_FIGHTS = 800;

export async function suggestCombinations(world: Candidate, play: Play): Promise<{ combination: Combination; winsInAHundred: number }[]> {
  const winsOf = async (combinations: Combination[], from: number, fights: number) => {
    const tally = await play({ ...world, combinations }, combinations.map((_, which): Job => ({ kind: "combination", which, from, to: from + fights })));
    return combinations.map((combination, i) => ({ combination, wins: share(tally, `combination ${i}`).wins })).sort((a, b) => b.wins - a.wins);
  };
  const first = await winsOf(possible(world), 0, FIRST_FIGHTS);
  // New fights for the best, because the best of many were also the luckiest.
  const best = await winsOf(first.slice(0, BEST).map(({ combination }) => combination), FIRST_FIGHTS, BEST_FIGHTS);
  const used = new Set<string>();
  return best.flatMap(({ combination, wins }) => {
    const [least, most] = LIMITS.combinations.wins;
    const payoff = combination[0][0];
    // Two skills that each help the other would come twice, the other way round.
    const skills = [...new Set(combination.flat())].sort().join();
    // A little inside the limits, and every one about another skill.
    if (wins < least + 2 || wins > most - 2 || used.has(payoff) || used.has(skills)) return [];
    used.add(payoff).add(skills);
    return [{ combination, winsInAHundred: Number(wins.toFixed(1)) }];
  });
}

const ON_ENEMIES = ["oneEnemy", "allEnemies"];
const ON_FRIENDS = ["oneAlly", "allAllies"];
/**
 * True when what a helper does can land on the creature the payoff looks at. `same` is when one creature has both.
 * A shield a friend puts on itself, say, never helps a skill that looks for a shield on its own user.
 */
function reaches({ target, strongerIf }: CreatureSkill, helper: CreatureSkill, same: boolean): boolean {
  const harmful = ["burn", "poison", "speedDown", "expose", "stun"].includes(strongerIf!.has);
  if (strongerIf!.who === "target" && ON_ENEMIES.includes(target)) return harmful && ON_ENEMIES.includes(helper.target);
  // What helps lands on the user of a skill on enemies (content/classes/README.md), so only its own creature gets it.
  return !harmful && (ON_FRIENDS.includes(helper.target) || same);
}

/** The combinations worth trying. Each one starts with the skill that hits harder. */
function possible(world: Candidate): Combination[] {
  const skills = allSkills(world);
  const payoffs = skills.filter(({ strongerIf }) => strongerIf);
  const each = Math.floor(TRIED / Math.max(1, payoffs.length));
  return payoffs.flatMap((payoff) => {
    const helpers = skills.filter(({ id, effects }) => id !== payoff.id && effects.some((effect) => kindOf(effect) === payoff.strongerIf!.has));
    // One creature that does it all by itself, three times over.
    const alone = helpers.filter((helper) => helper.classId === payoff.classId && helper.part !== payoff.part && reaches(payoff, helper, true)).map(({ id }) => [[payoff.id, id], [payoff.id, id], [payoff.id, id]]);
    // Two others that make it true.
    const others = helpers.filter((helper) => reaches(payoff, helper, false));
    const together = others.flatMap((one, i) => others.slice(i + 1).map((other) => [[payoff.id], [one.id], [other.id]]));
    const all = [...alone, ...together];
    // Evenly out of the whole list, so that no class is left out.
    return all.filter((_, i) => i % Math.ceil(all.length / Math.max(1, each)) === 0);
  });
}
