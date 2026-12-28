// Seals a boss or a whole world so nobody can read it by opening the file (#220, #520). How to use it: convex/README.md
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { runnerImport } from "vite";
import { newKey, seal } from "../convex/sealedFile.ts";
import { checkContent, type ContentFile } from "./content-checker.ts";

const [command, plainFile, sealedFile] = process.argv.slice(2);
const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const repo = realpathSync(resolve(import.meta.dirname, ".."));

/** Reads the readable file. Nothing about what is in it is ever printed, not even where it is wrong. */
function read(file: string): unknown {
  const inside = (path: string) => !relative(repo, path).startsWith("..");
  if (inside(realpathSync(file))) stop("Keep the readable file outside this folder, so it can never be committed.");
  if (!resolve(sealedFile).endsWith(".sealed.json")) stop("The sealed file's name must end in .sealed.json");
  if (!inside(realpathSync(dirname(resolve(sealedFile))))) stop("Save the sealed file inside this folder, under content/.");
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return stop("The readable file is not valid JSON.");
  }
}

/** Checks a world the way the server will, and the way the practice world's files are checked. Says only which part fails. */
async function checkWorld(content: unknown) {
  const { module } = await runnerImport<typeof import("../convex/sealedWorld.ts")>(resolve(repo, "convex/sealedWorld.ts"), {
    configFile: false,
    root: repo,
    logLevel: "silent",
  });
  try {
    module.readWorld(content);
  } catch (error) {
    stop(error instanceof module.SealedWorldProblem ? error.message : "The sealed world does not pass its check.");
  }
  const { classes, regions } = content as Record<"classes" | "regions", { id: string }[]>;
  const asFiles = (folder: string, items: { id: string }[]): ContentFile[] =>
    items.map((item) => ({ path: `${folder}/${item.id}.json`, text: JSON.stringify(item) }));
  const { problems } = checkContent([...asFiles("classes", classes), ...asFiles("regions", regions)]);
  const failed = ["classes", "regions"].filter((folder) => problems.some((problem) => problem.startsWith(`${folder}/`)));
  if (failed.length > 0) stop(`The sealed world does not pass its check: ${failed.join(", ")}.`);
}

if (command === "new-key") {
  process.stdout.write(newKey());
} else if ((command === "seal" || command === "seal-world") && plainFile && sealedFile) {
  const content = read(plainFile);
  const key = process.env.BOSS_FILE_KEY ?? stop("Set BOSS_FILE_KEY for this one command first.");
  if (command === "seal-world") await checkWorld(content);
  writeFileSync(sealedFile, `${JSON.stringify(await seal(content, key), null, 2)}\n`);
  console.log(`Sealed into ${sealedFile}. You can delete the readable file now.`);
} else {
  stop(
    [
      "Use one of these:",
      "npm run boss new-key",
      "npm run boss seal <readable file> content/encounters/<name>.sealed.json",
      "npm run boss seal-world <readable file> content/season/<name>.sealed.json",
    ].join("\n"),
  );
}
