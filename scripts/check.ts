// Every check a pull request gets, on your own laptop (npm run check), or only what your change touches (npm run check:quick).
//
// The checks run side by side, because each waits for nothing of the others. Only what failed is shown in full.
// `--quick` leaves out the tests that load nothing you changed since they last ran. It knows what a test loads, but not
// what it reads from disk by itself, such as the files under content/. So it is for while you work: before a pull request
// run the whole check.
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

export interface Check {
  name: string;
  command: string[];
  /** Whether it also runs while you work. */
  quick: boolean;
}

/** The checks, with extra words for the test runner, such as --maxWorkers=4. */
export function checks(quick: boolean, extra: readonly string[] = []): Check[] {
  const all: Check[] = [
    { name: "Tests", command: ["vitest", "run", "--reporter=dot", ...(quick ? ["--sinceLastRun", "--passWithNoTests"] : []), ...extra], quick: true },
    { name: "Types", command: ["tsc", "--noEmit", "-p", "tsconfig.json"], quick: true },
    { name: "Types of the server", command: ["tsc", "--noEmit", "-p", "convex/tsconfig.json"], quick: true },
    { name: "Content", command: ["node", "scripts/validate-content.ts"], quick: true },
    { name: "List of decisions", command: ["node", "scripts/build-decisions-index.mjs", "--check"], quick: false },
    { name: "Website", command: ["vite", "build", "--logLevel", "error"], quick: false },
  ];
  return quick ? all.filter((check) => check.quick) : all;
}

/** Runs one check. `npm run` puts the programs of this project on the path. */
const run = ({ name, command: [program, ...args] }: Check) =>
  new Promise<{ name: string; ok: boolean; said: string; seconds: number }>((resolve) => {
    const began = Date.now();
    let said = "";
    const end = (ok: boolean) => resolve({ name, ok, said, seconds: (Date.now() - began) / 1000 });
    const going = spawn(program!, args, { stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
    for (const stream of [going.stdout, going.stderr]) stream.on("data", (text: Buffer) => (said += text));
    going.on("error", (error) => {
      said += String(error);
      end(false);
    });
    going.on("close", (code) => end(code === 0));
  });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const extra = process.argv.slice(2);
  const quick = extra.includes("--quick");
  const began = Date.now();
  const results = await Promise.all(
    checks(quick, extra.filter((word) => word !== "--quick")).map(async (check) => {
      const result = await run(check);
      const count = /Tests\s+(.+)/.exec(result.said)?.[1];
      console.log(`${result.ok ? "✅" : "❌"} ${result.name} (${result.seconds.toFixed(1)} s)${count ? `: ${count}` : ""}`);
      return result;
    }),
  );
  for (const { name, said } of results.filter(({ ok }) => !ok)) console.log(`\n--- ${name} ---\n${said.trim()}`);
  console.log(`\n${((Date.now() - began) / 1000).toFixed(0)} seconds.${quick ? " Only what you changed was tested. Before a pull request: npm run check" : ""}`);
  process.exit(results.every(({ ok }) => ok) ? 0 : 1);
}
