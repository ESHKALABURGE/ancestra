import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["apps/**/*.test.{ts,tsx}", "packages/**/*.test.ts", "convex/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
