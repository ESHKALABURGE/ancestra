// First version of the content checker: every .json file under content/ must be valid JSON.
// Checking against the agreed data shapes comes with issue #73.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const files = readdirSync("content", { recursive: true })
  .map(String)
  .filter((name) => name.endsWith(".json"));

let failed = 0;
for (const name of files) {
  const path = join("content", name);
  try {
    JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    failed += 1;
    console.error(`${path}: ${error.message}`);
  }
}

console.log(`Checked ${files.length} content file(s), ${failed} with problems.`);
process.exit(failed ? 1 : 0);
