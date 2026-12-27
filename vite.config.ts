import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "apps/web",
  // Settings files such as .env.local sit at the top of the repo.
  envDir: "../..",
  // The database client lives in convex/, outside the web folder.
  server: { fs: { allow: ["../.."] } },
  plugins: [react()],
  build: { outDir: "../../dist", emptyOutDir: true },
});
