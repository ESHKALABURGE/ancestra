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

export default defineConfig({
  plugins: [loadWasm, scrambleOnce],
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
