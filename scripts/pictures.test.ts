import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { originalOf, pictureIn } from "../apps/web/src/ui-kit/pictures.ts";
import { pictureCopies } from "./pictures.ts";

/** A made-up folder with originals and one with small copies. */
function folders(originals: Record<string, string>, small: Record<string, string> = {}, madeFrom: Record<string, string> = {}) {
  const top = mkdtempSync(join(tmpdir(), "pictures-"));
  const put = (path: string, text: string) => {
    mkdirSync(join(top, path, ".."), { recursive: true });
    writeFileSync(join(top, path), text);
  };
  for (const [name, text] of Object.entries(originals)) put(`assets/${name}`, text);
  for (const [name, text] of Object.entries(small)) put(`small/${name}`, text);
  put("small/made-from.json", JSON.stringify(madeFrom));
  return pictureCopies(join(top, "assets"), join(top, "small"));
}
const markOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const sent = (copy?: { file: string }) => readFileSync(copy!.file, "utf8");

test("a picture is sent as its small copy, and the page finds it under the address it works out itself", () => {
  const { versions, copies, notSmall } = folders({ "creatures/one/body.png": "painting" }, { "creatures/one/body.webp": "small" }, { "creatures/one/body": markOf("painting") });
  expect(sent(copies[0])).toBe("small");
  expect(notSmall).toEqual([]);
  expect(`/${copies[0]!.address}`).toBe(pictureIn(versions, "/assets/creatures/one/body.png"));
  expect(originalOf(`https://game.test/${copies[0]!.address}`)).toBe("/assets/creatures/one/body.png");
});

test("a new or a changed picture without a small copy of its own is sent as it is", () => {
  const old = { "vfx/a.webp": "small copy of the old one" };
  const { versions, copies, notSmall } = folders({ "vfx/a.png": "changed", "vfx/b.png": "new" }, old, { "vfx/a": markOf("the old one") });
  expect(copies.map(sent).sort()).toEqual(["changed", "new"]);
  expect(notSmall.sort()).toEqual(["vfx/a.png", "vfx/b.png"]);
  expect(copies.map(({ address }) => `/${address}`).sort()).toEqual(["a", "b"].map((name) => pictureIn(versions, `/assets/vfx/${name}.png`)));
});

test("a changed picture gives its folder a new address, and no other folder", () => {
  const before = folders({ "vfx/a.png": "one", "ui/b.svg": "same", "audio/music/c.mp3": "song" });
  const after = folders({ "vfx/a.png": "two", "ui/b.svg": "same", "audio/music/c.mp3": "song" });
  expect(after.versions.vfx).not.toBe(before.versions.vfx);
  expect([after.versions.ui, after.versions["audio/music"]]).toEqual([before.versions.ui, before.versions["audio/music"]]);
  expect(pictureIn(after.versions, "/assets/audio/music/c.mp3")).toMatch(/^\/pictures\/[0-9a-f]{8}\/audio\/music\/c\.mp3$/);
});

test("an address that is not one of our pictures stays as it is", () => {
  const { versions } = folders({ "vfx/a.png": "one" });
  for (const address of ["https://server.test/picture/abc", "/assets/nowhere/a.png", "data:image/png;base64,AA", "/assets/constructor/a.png", ""]) expect(pictureIn(versions, address)).toBe(address);
  expect(originalOf("/assets/vfx/a.png")).toBeNull();
});

test("the real pictures all get a copy, and only folders with a version in the name are kept without asking", () => {
  const web = fileURLToPath(new URL("../apps/web", import.meta.url));
  const { versions, copies } = pictureCopies(join(web, "public/assets"), join(web, "pictures"));
  expect(copies.length).toBeGreaterThan(400);
  expect(new Set(copies.map(({ address }) => address)).size).toBe(copies.length);
  expect(Object.values(versions).every((version) => /^[0-9a-f]{8}$/.test(version))).toBe(true);
  const kept = [...readFileSync(join(web, "public/_headers"), "utf8").matchAll(/^(\/\S+)\n\s+Cache-Control: .*immutable/gm)].map(([, path]) => path);
  expect(kept).toEqual(["/code/*", "/pictures/*"]);
});
