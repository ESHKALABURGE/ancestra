// Where a picture or a song of public/assets is on the published site.
//
// In the code a picture is always called by its own name, such as "/assets/battle/bg-wakeshore.png". The published site
// also has a copy under an address with a version in it, which a browser may keep for a year and never ask about again
// (scripts/pictures.ts makes them). `picture` gives that address, and belongs where the address goes to the browser.
// On a laptop and in tests there are no such copies, and a picture keeps its own name.

// Written into the website when it is built, by vite.config.ts: for each folder of public/assets its version.
declare const __PICTURE_VERSIONS__: Readonly<Record<string, string>> | undefined;
const VERSIONS = typeof __PICTURE_VERSIONS__ === "undefined" ? {} : __PICTURE_VERSIONS__;

export function pictureIn(versions: Readonly<Record<string, string>>, address: string): string {
  const [, folder = "", name = "", kind = ""] = /^\/assets\/(.+)\/([^/]+)\.(png|svg|mp3)$/.exec(address) ?? [];
  const version = Object.hasOwn(versions, folder) ? versions[folder] : undefined;
  return version ? `/pictures/${version}/${folder}/${name}.${kind === "png" ? "webp" : kind}` : address;
}

/** The address to load a picture or a song of ours from. Any other address stays as it is. */
export const picture = (address: string): string => pictureIn(VERSIONS, address);

/** The picture's own name again, which always works, or null when it is not one of those copies. */
export function originalOf(address: string): string | null {
  const [, path, kind] = /\/pictures\/[0-9a-f]+\/(.+)\.(webp|svg|mp3)$/.exec(address) ?? [];
  return path ? `/assets/${path}.${kind === "webp" ? "png" : kind}` : null;
}

/**
 * A page that was open while a new version went live still asks for the copies of its own version, which are gone.
 * Such a picture is loaded by its own name instead, before anything on the page hears that it failed.
 */
export function loadOriginalsWhenGone(page: Window) {
  page.addEventListener(
    "error",
    (event) => {
      const image = event.target;
      const inDrawing = image instanceof SVGImageElement;
      if (!inDrawing && !(image instanceof HTMLImageElement)) return;
      const original = originalOf(inDrawing ? image.href.baseVal : image.src);
      if (!original) return;
      event.stopImmediatePropagation();
      if (inDrawing) image.setAttribute("href", original);
      else image.src = original;
    },
    true,
  );
}
