// One of the computer's cores, playing the fights it is handed (cores.ts). It hands back counts, and never an error text.
import { parentPort } from "node:worker_threads";
import { resolve } from "node:path";
import { runnerImport } from "vite";

const root = resolve(import.meta.dirname, "../..");
const { module } = await runnerImport<typeof import("./measure.ts")>(resolve(import.meta.dirname, "measure.ts"), {
  configFile: false,
  root,
  logLevel: "silent",
});
let play: ReturnType<typeof module.measurer>;

parentPort!.on("message", ({ world, job }) => {
  try {
    if (world) play = module.measurer(world);
    if (job) parentPort!.postMessage({ tally: play(job) });
  } catch {
    // The real reason can name a skill, so it is thrown away here.
    parentPort!.postMessage({ failed: true });
  }
});
parentPort!.postMessage({ ready: true });
