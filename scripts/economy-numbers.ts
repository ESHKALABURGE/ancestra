// Finds XP, energy and cost numbers written in the code instead of in content/economy.json (D-47, #139).

export interface CodeFile {
  /** Where it is in the repo, for example "convex/walk.ts". */
  path: string;
  text: string;
}

/**
 * Files that may still hold such numbers, each with the card that takes them out. Take a line away when its card is
 * done. Do not add one to get past this check: put the number in content/economy.json.
 */
export const NOT_YET: Record<string, string> = {
  "convex/standIns.ts": "the sample tasks' rewards (#76 to #78) and the unlock levels (#36)",
};

/** Words in a name that mean XP, energy or a price. */
const NAME = "[A-Za-z_]*(?:energy|cost|price|wager|reward|xp(?![a-z]))[A-Za-z_]*";
/** Such a name being given a number, or a list that starts with one: `energy: 20`, `XP_COST = [5, 10]`. */
const GIVEN = new RegExp(`\\b(${NAME})\\??["']?(?:\\s*:\\s*[A-Za-z][\\w<>\\[\\] ]*)?\\s*[:=]\\s*\\[?\\s*-?(\\d[\\d_.]*)`, "gi");
/** Such a name being changed by a number, or compared with one: `energy - 5`, `cost >= 20`. Not multiplied: `wager * 2` is both players' wagers. */
const USED = new RegExp(`\\b(${NAME})\\s*(?:[-+]=?|[<>]=?|[!=]==?)\\s*(\\d[\\d_.]*)`, "gi");

const withoutComments = (text: string) =>
  // Every line stays where it is, so that a problem names the right one.
  text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/.*$/gm, "$1");

/** One line per number that belongs in the economy file. 0 and 1 are fine: they are not amounts anyone would tune. */
export function economyNumbers(files: CodeFile[]): string[] {
  return files.flatMap(({ path, text }) => {
    if (Object.hasOwn(NOT_YET, path)) return [];
    return withoutComments(text)
      .split("\n")
      .flatMap((line, index) =>
        [...line.matchAll(GIVEN), ...line.matchAll(USED)]
          .filter(([, , number]) => Number(number.replaceAll("_", "")) > 1)
          .map(([, name, number]) => `${path}:${index + 1}: "${name}" is ${number}. Put it in content/economy.json and read it from there.`),
      );
  });
}
