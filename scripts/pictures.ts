// The copies of the pictures and songs that the published site sends. Run by vite.config.ts when the site is built.
//
// Every file of apps/web/public/assets is published under its own name, as always. Next to that it gets a copy at
// /pictures/<version>/<folder>/<name>, where the version is worked out from what is in the folder. A browser may keep
// such a copy for a year without asking again (apps/web/public/_headers), because a changed picture gets a new address.
// For a PNG the copy is the small WebP of apps/web/pictures, made by scripts/shrink-pictures.py. When that is missing,
// or was made from an older picture, the PNG itself is sent under that name: a browser looks at the file, not its name.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

interface Copy {
  /** Where it is on the site, without the first slash. */
  address: string;
  file: string;
}
export interface PictureCopies {
  /** For each folder of public/assets its version. The page works out the address with it (ui-kit/pictures.ts). */
  versions: Record<string, string>;
  copies: Copy[];
  /** Pictures without a small copy that belongs to them. */
  notSmall: string[];
}

const markOf = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");

/** Works out the copies. `assets` is the folder with the originals, `small` the one with the small copies. */
export function pictureCopies(assets: string, small: string): PictureCopies {
  const list = join(small, "made-from.json");
  const madeFrom: Record<string, string> = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};
  const folders = new Map<string, { name: string; file: string; mark: string }[]>();
  const notSmall: string[] = [];
  for (const entry of readdirSync(assets, { recursive: true, withFileTypes: true })) {
    const [, stem, kind] = /^(.+)\.(png|svg|mp3)$/.exec(entry.name) ?? [];
    if (!entry.isFile() || !stem) continue;
    const folder = entry.parentPath.slice(assets.length + 1).replaceAll("\\", "/");
    if (!folder) continue;
    let file = join(entry.parentPath, entry.name);
    let mark = markOf(readFileSync(file));
    if (kind === "png") {
      const copy = join(small, folder, `${stem}.webp`);
      if (madeFrom[`${folder}/${stem}`] === mark.slice(0, 16) && existsSync(copy)) {
        file = copy;
        mark = markOf(readFileSync(copy));
      } else notSmall.push(`${folder}/${entry.name}`);
    }
    folders.set(folder, [...(folders.get(folder) ?? []), { name: `${stem}.${kind === "png" ? "webp" : kind}`, file, mark }]);
  }
  const versions: Record<string, string> = {};
  const copies: Copy[] = [];
  for (const [folder, files] of [...folders].sort(([one], [two]) => (one < two ? -1 : 1))) {
    const inside = files.map(({ name, mark }) => `${name} ${mark}`).sort();
    versions[folder] = markOf(inside.join("\n")).slice(0, 8);
    for (const { name, file } of files) copies.push({ address: `pictures/${versions[folder]}/${folder}/${name}`, file });
  }
  return { versions, copies, notSmall };
}

/** Puts the copies in the published site. */
export function publishPictures({ copies, notSmall }: PictureCopies): Plugin {
  return {
    name: "publish-pictures",
    apply: "build",
    generateBundle() {
      for (const { address, file } of copies) this.emitFile({ type: "asset", fileName: address, source: readFileSync(file) });
      if (notSmall.length > 0) this.info(`${notSmall.length} pictures have no small copy yet, so they are sent as they are. To make them: npm run pictures`);
    },
  };
}
