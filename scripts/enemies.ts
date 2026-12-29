// How hard are the wild creatures and the boss, and how well do they play? The computer plays a few thousand fights
// with whatever is in content/, in about a minute. Run it again after changing skills, encounter tables or the boss:
//
//   npm run enemies                              every question
//   npm run enemies -- --only boss               only the questions with this word in their name
//   npm run enemies -- --cores 2                 on fewer cores, so slower
//   npm run enemies -- --picker <file>           with another version of wild-picker.ts, to compare two of them
//
// What a class or a skill is worth against another is not measured here.
import { readdirSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { runnerImport } from "vite";
import type { Count, Question, World } from "./enemyFights";

const root = resolve(import.meta.dirname, "..");
/** Left free, so the computer stays usable. */
const CORES_LEFT_FREE = 3;
const FIGHTS_IN_ONE_GO = 25;
const load = async <T>(path: string) => (await runnerImport<T>(resolve(root, path), { configFile: false, root, logLevel: "silent" })).module;
const filesIn = (folder: string) =>
  readdirSync(resolve(root, "content", folder)).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(readFileSync(resolve(root, "content", folder, name), "utf8")));

function readWorld(): World {
  const encounters = filesIn("encounters");
  return { classes: filesIn("classes"), regions: filesIn("regions"), tables: encounters.filter((one) => "groupSizes" in one), bosses: encounters.filter((one) => !("groupSizes" in one)) };
}

/** Every question, with how many fights it needs. The map everybody starts on always sends one creature. */
function questionsFor(world: World): Question[] {
  const land = world.regions.map(({ id }) => world.tables.find((table) => table.regionId === id && table.creatures.length > 1)!).sort((a, b) => a.sharpness - b.sharpness);
  const [first, ...others] = land;
  const hardest = land[land.length - 1];
  return [
    ...world.classes.map(({ id, name }) => ({ name: `First map, alone with a ${name}`, against: first.id, team: { starter: id }, size: 1, from: 0, to: 150 }) as const),
    ...others.map(({ id }) => ({ name: `${id}, three against three`, against: id, team: "good", size: 3, from: 0, to: 500 }) as const),
    ...(["hunter", "guardian", "disruptor", "erratic"] as const).map((style) => ({ name: `${hardest.id}, all three ${style}`, against: hardest.id, team: "good", size: 3, style, from: 0, to: 300 }) as const),
    ...world.bosses.map(({ id }) => ({ name: `The boss ${id}`, against: id, team: "good", from: 0, to: 1500 }) as const),
  ];
}

if (isMainThread) {
  const option = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
  const world = readWorld();
  const only = option("--only");
  const questions = questionsFor(world).filter(({ name }) => !only || name.toLowerCase().includes(only.toLowerCase()));
  const waiting = questions.flatMap((question, place) =>
    Array.from({ length: Math.ceil(question.to / FIGHTS_IN_ONE_GO) }, (_, i) => ({ place, question: { ...question, from: i * FIGHTS_IN_ONE_GO, to: Math.min(question.to, (i + 1) * FIGHTS_IN_ONE_GO) } })),
  );
  const counts: Count[] = questions.map(() => ({}));
  const cores = Number(option("--cores")) || Math.max(1, availableParallelism() - CORES_LEFT_FREE);
  const { addTo } = await load<typeof import("./enemyFights")>("scripts/enemyFights.ts");
  await Promise.all(
    Array.from({ length: cores }, () => new Promise<void>((done, fail) => {
      const worker = new Worker(import.meta.filename, { workerData: { picker: option("--picker") } });
      let place = -1;
      const next = () => {
        const job = waiting.shift();
        if (!job) return void worker.terminate().then(() => done());
        place = job.place;
        worker.postMessage(job.question);
      };
      worker.on("error", fail);
      worker.on("message", (count: Count | "ready") => {
        if (count !== "ready") addTo(counts[place], count);
        next();
      });
    })),
  );
  console.table(
    Object.fromEntries(
      questions.map(({ name }, place) => {
        const count = counts[place];
        const of = (what: string, all = "wild moves") => Math.round((100 * (count[what] ?? 0)) / count[all]);
        return [
          name,
          {
            "player wins in 100": of("won", "fights"),
            "turns a fight": Math.round(count.turns / count.fights),
            "mana a move": Number((count["mana spent"] / count["wild moves"]).toFixed(1)),
            "Health a move": Number((count.damage / count["wild moves"]).toFixed(1)),
            "attacks %": of("move: attacks"),
            "helps %": of("move: helps its side"),
            "stuns, slows %": of("move: stuns, slows or speeds up"),
            "plain %": of("move: plain attack"),
            "rests %": of("move: rests"),
            "wasted %": of("wasted moves"),
          },
        ];
      }),
    ),
  );
} else {
  const { fightsIn } = await load<typeof import("./enemyFights")>("scripts/enemyFights.ts");
  const { picker } = workerData as { picker?: string };
  const other = picker ? (await load<{ pickWildMove: Parameters<typeof fightsIn>[1] }>(resolve(picker))).pickWildMove : undefined;
  const play = fightsIn(readWorld(), other);
  parentPort!.on("message", (question: Question) => parentPort!.postMessage(play(question)));
  parentPort!.postMessage("ready");
}
