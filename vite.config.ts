import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { errorSettings } from "./scripts/error-settings.ts";
import { onlyUsedShapes } from "./scripts/only-used-shapes.ts";
import { pictureCopies, publishPictures } from "./scripts/pictures.ts";

const web = (folder: string) => fileURLToPath(new URL(`./apps/web/${folder}`, import.meta.url));

export default defineConfig(({ command, isPreview }) => {
  // Only the published site has the small copies of the pictures. On a laptop a new picture shows at once.
  const pictures = command === "build" ? pictureCopies(web("public/assets"), web("pictures")) : undefined;
  return {
    root: "apps/web",
    // Settings files such as .env.local sit at the top of the repo.
    envDir: "../..",
    // The database client lives in convex/, outside the web folder.
    server: { fs: { allow: ["../.."] } },
    plugins: [react(), onlyUsedShapes(), pictures && publishPictures(pictures)],
    // Whether the error page shows details, and which version of the website this is (#509).
    define: {
      ...errorSettings(process.env, command === "serve" && !isPreview),
      ...(pictures && { __PICTURE_VERSIONS__: JSON.stringify(pictures.versions) }),
    },
    build: {
      outDir: "../../dist",
      emptyOutDir: true,
      // Everything in this folder has a version in its name, so a browser may keep it (public/_headers).
      assetsDir: "code",
      // In kB. The build warns when the first piece of code grows past this: then something Home does not need slipped in.
      chunkSizeWarningLimit: 750,
      rolldownOptions: {
        // Nothing in these folders does anything by just being loaded, so a page gets only the pieces it uses.
        treeshake: { moduleSideEffects: (id) => !/\/(?:apps\/web\/src\/(?:ui-kit|screens|photo)|packages)\/.*\.tsx?$/.test(id) },
      },
    },
  };
});
