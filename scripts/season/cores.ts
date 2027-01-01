import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import type { Job, MeasuredWorld, Tally } from "./measure";
import { CORES_LEFT_FREE, FIGHTS_IN_ONE_GO } from "./limits.ts";

/** Cuts a job into small pieces, so that no core waits long for another one. */
export const pieces = (job: Job): Job[] =>
  Array.from({ length: Math.ceil((job.to - job.from) / FIGHTS_IN_ONE_GO) }, (_, i) => ({
    ...job,
    from: job.from + i * FIGHTS_IN_ONE_GO,
    to: Math.min(job.to, job.from + (i + 1) * FIGHTS_IN_ONE_GO),
  }));

export function addUp(tallies: Iterable<Tally>): Tally {
  const all: Tally = {};
  for (const tally of tallies) {
    for (const [name, [won, of]] of Object.entries(tally)) {
      const row = (all[name] ??= [0, 0]);
      row[0] += won;
      row[1] += of;
    }
  }
  return all;
}

export type Play = (world: MeasuredWorld, jobs: Job[]) => Promise<Tally>;

/** Starts one worker for each core we may use, hands the work out, and stops them all at the end, also after a failure. */
export async function withCores<T>(use: (play: Play) => Promise<T>): Promise<T> {
  const most = Math.max(1, availableParallelism() - CORES_LEFT_FREE);
  const count = Math.min(most, Number(process.env.SEASON_CORES) || most);
  const workers = Array.from({ length: count }, () => new Worker(resolve(import.meta.dirname, "worker.ts"), { stdout: true, stderr: true }));
  const answer = (worker: Worker) =>
    new Promise<{ tally?: Tally; failed?: true }>((done, fail) => {
      const stop = () => fail(new Error("A fight could not be played."));
      worker.once("error", stop);
      worker.once("message", (message) => {
        worker.off("error", stop);
        if (message.failed) stop();
        else done(message);
      });
    });
  try {
    await Promise.all(workers.map(answer));
    return await use(async (world, jobs) => {
      const waiting = jobs.flatMap(pieces);
      const tallies: Tally[] = [];
      await Promise.all(
        workers.map(async (worker) => {
          worker.postMessage({ world });
          for (let job = waiting.shift(); job; job = waiting.shift()) {
            const told = answer(worker);
            worker.postMessage({ job });
            tallies.push((await told).tally!);
          }
        }),
      );
      return addUp(tallies);
    });
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}
