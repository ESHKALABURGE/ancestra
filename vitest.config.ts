import { readFileSync } from "node:fs";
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

export default defineConfig({
  plugins: [loadWasm],
  test: {
    server: { deps: { inline: [/convex-test/, /@convex-dev/, /password-hash-wasm/] } },
    // The login service checks who signed a token. In tests the database has no real address.
    // Everybody may join, except where a test is about the invite code (convex/invites.test.ts).
    env: { CONVEX_CLOUD_URL: "https://test.invalid", INVITE_CODE: "everyone" },
    include: ["apps/**/*.test.{ts,tsx}", "packages/**/*.test.ts", "convex/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
