import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The login service scrambles passwords with a WebAssembly file. Convex can load one; the test runner needs this.
const loadWasm = {
  name: "load-wasm",
  enforce: "pre" as const,
  load(id: string) {
    const file = id.split("?")[0];
    if (!file.endsWith(".wasm")) return null;
    const bytes = readFileSync(file).toString("base64");
    return `export default new WebAssembly.Module(Uint8Array.from(atob("${bytes}"), (c) => c.charCodeAt(0)));`;
  },
};

/** In tests the same password is scrambled only once: see convex/test.passwords.ts, which itself gets the real one. */
const passwords = fileURLToPath(new URL("./convex/test.passwords.ts", import.meta.url));
const scrambleOnce = {
  name: "scramble-once",
  enforce: "pre" as const,
  resolveId: (id: string, from?: string) => (id === "password-hash-wasm/argon2id" && from !== passwords ? passwords : null),
};

/**
 * On the live server each function can start on a fresh machine, where the sealed world is still closed. In tests all of
 * them share one, so a function that forgot to open it worked there and crashed for the first player (the Progress
 * page, version 2.0). So here the world is closed again for every function, also in the practice world: one that asks
 * for a skill or a map before `openWorld` fails its test. Asking outside a function, as a test itself does, is fine.
 */
const closedWorld = {
  name: "closed-world",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    const file = id.split("?")[0]!;
    const must = (changed: string) => {
      if (changed === code) throw new Error(`vitest.config.ts: closed-world no longer fits ${file}.`);
      return changed;
    };
    if (file.endsWith("/convex/_generated/server.js")) {
      const wrapped = code.replace(/^export const (query|mutation|action|internalQuery|internalMutation|internalAction) = (\w+);/gm, "export const $1 = startsClosed($2);");
      return `import { AsyncLocalStorage } from "node:async_hooks";
globalThis.worldOfFunction ??= new AsyncLocalStorage();
const startsClosed = (make) => (made) => make(typeof made === "function" ? made : { ...made, handler: (...given) => globalThis.worldOfFunction.run({ open: false }, () => made.handler(...given)) });
${must(wrapped)}`;
    }
    if (file.endsWith("/convex/theWorld.ts")) {
      const opens = must(code.replace("export async function openWorld(): Promise<void> {", "$& const here = (globalThis as any).worldOfFunction?.getStore(); if (here) here.open = true;"));
      const asked = opens.replace(/^(export const \w+ = \(\)(?:: [^=]+)? => )(.+);$/gm, "$1(mustBeOpen(), $2);");
      if (asked === opens) throw new Error(`vitest.config.ts: closed-world no longer fits ${file}.`);
      return `${asked}\nfunction mustBeOpen() { if ((globalThis as any).worldOfFunction?.getStore()?.open === false) throw new Error("This function asks for the world before it is open. Call openWorld first (convex/theWorld.ts)."); }`;
    }
    return null;
  },
};

export default defineConfig({
  plugins: [loadWasm, scrambleOnce, closedWorld],
  test: {
    setupFiles: ["./vitest.setup.ts"],
    // This kind of worker starts with less work than a whole new program.
    pool: "threads",
    // Remembers which files each test loads, so that npm run check:quick knows what a change touches.
    experimental: { recordDependencies: true },
    server: { deps: { inline: [/convex-test/, /@convex-dev/, /password-hash-wasm/] } },
    // The login service checks who signed a token. In tests the database has no real address.
    // Everybody may join, except where a test is about the invite code (convex/invites.test.ts).
    env: { CONVEX_CLOUD_URL: "https://test.invalid", INVITE_CODE: "everyone" },
    projects: [
      {
        // The rules of the game only work things out and put nothing aside, so these files can share a worker and need
        // not load the same rules again each time. A test here must never replace a piece of code (vi.mock) or a global.
        extends: true,
        test: { name: "rules", include: ["packages/**/*.test.ts"], isolate: false },
      },
      {
        // Everything else gets a fresh worker for each file.
        extends: true,
        test: { name: "game", include: ["apps/**/*.test.{ts,tsx}", "convex/**/*.test.ts", "scripts/**/*.test.ts"] },
      },
    ],
  },
});
