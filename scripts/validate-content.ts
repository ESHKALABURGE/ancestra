// Checks every file under content/ against the agreed shapes (#73). Run it with: npm run validate:content
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkContent } from "./content-checker.ts";
import { pictureInGame } from "./patch-note-checks.ts";

const files = readdirSync("content", { recursive: true })
  .map((name) => String(name).replaceAll("\\", "/"))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((path) => ({ path, text: readFileSync(join("content", path), "utf8") }));

const { problems, unchecked } = checkContent(files, pictureInGame);
for (const path of unchecked) console.log(`content/${path}: valid JSON, but its shape is not agreed yet, so only that was checked.`);
for (const problem of problems) console.error(`content/${problem}`);
console.log(`Checked ${files.length} content file(s), ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
