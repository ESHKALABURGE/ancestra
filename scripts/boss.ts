// Seals a boss file so nobody can read it by opening it (#220). How to use it: convex/README.md
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { newKey, seal } from "../convex/sealedFile.ts";

const [command, plainFile, sealedFile] = process.argv.slice(2);
const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};

if (command === "new-key") {
  process.stdout.write(newKey());
} else if (command === "seal" && plainFile && sealedFile) {
  const repo = realpathSync(resolve(import.meta.dirname, ".."));
  const inside = (file: string) => !relative(repo, file).startsWith("..");
  if (inside(realpathSync(plainFile))) stop("Keep the readable boss file outside this folder, so it can never be committed.");
  if (!resolve(sealedFile).endsWith(".sealed.json")) stop("The sealed file's name must end in .sealed.json");
  if (!inside(realpathSync(dirname(resolve(sealedFile))))) stop("Save the sealed file in content/encounters/.");
  const key = process.env.BOSS_FILE_KEY ?? stop("Set BOSS_FILE_KEY for this one command first.");
  writeFileSync(sealedFile, `${JSON.stringify(await seal(JSON.parse(readFileSync(plainFile, "utf8")), key), null, 2)}\n`);
  console.log(`Sealed into ${sealedFile}. You can delete the readable file now.`);
} else {
  stop("Use: npm run boss new-key   or   npm run boss seal <readable file> content/encounters/<name>.sealed.json");
}
