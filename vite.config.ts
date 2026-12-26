import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "apps/web",
  // Settings files such as .env.local sit at the top of the repo.
  envDir: "../..",
  plugins: [react()],
  build: { outDir: "../../dist", emptyOutDir: true },
});
