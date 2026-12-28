import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { errorSettings } from "./scripts/error-settings.ts";

export default defineConfig(({ command, isPreview }) => ({
  root: "apps/web",
  // Settings files such as .env.local sit at the top of the repo.
  envDir: "../..",
  // The database client lives in convex/, outside the web folder.
  server: { fs: { allow: ["../.."] } },
  plugins: [react()],
  // Whether the error page shows details, and which version of the website this is (#509).
  define: errorSettings(process.env, command === "serve" && !isPreview),
  build: { outDir: "../../dist", emptyOutDir: true },
}));
