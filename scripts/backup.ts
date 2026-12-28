// Copies the live game's data out of Convex and locks the copy (#382). Every step is in scripts/README.md.
import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** A locked copy starts with this, then 12 bytes that differ every time, a 16-byte seal, and the scrambled copy. */
const MARK = Buffer.from("ancestra-backup-1\n");
const IV = 12;
const SEAL = 16;
/** Every copy has to hold these, or something went wrong while it was made. */
const MUST_HOLD = ["players/documents.jsonl", "creatures/documents.jsonl", "_storage/documents.jsonl"];
/** GitHub refuses a file over 100 MB. This stops a little earlier, with words that say what to do. */
const MOST_BYTES = 95 * 1024 * 1024;

export const newKey = () => randomBytes(32).toString("base64");

function loadKey(key: string): Buffer {
  const bytes = Buffer.from(key.trim(), "base64");
  if (bytes.length !== 32) throw new Error("The backup key is missing or not the right length. Make one with: npm run -s backup new-key");
  return bytes;
}

/** Scrambles a copy with AES-256-GCM, which also notices any change to it. */
export function lock(copy: Buffer, key: string): Buffer {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", loadKey(key), iv, { authTagLength: SEAL });
  const data = Buffer.concat([cipher.update(copy), cipher.final()]);
  return Buffer.concat([MARK, iv, cipher.getAuthTag(), data]);
}

export function unlock(locked: Buffer, key: string): Buffer {
  const loaded = loadKey(key);
  if (!locked.subarray(0, MARK.length).equals(MARK)) throw new Error("This is not a locked copy of the game.");
  const [ivEnd, sealEnd] = [MARK.length + IV, MARK.length + IV + SEAL];
  const decipher = createDecipheriv("aes-256-gcm", loaded, locked.subarray(MARK.length, ivEnd), { authTagLength: SEAL });
  decipher.setAuthTag(locked.subarray(ivEnd, sealEnd));
  try {
    return Buffer.concat([decipher.update(locked.subarray(sealEnd)), decipher.final()]);
  } catch {
    throw new Error("This copy cannot be opened: the key is wrong, or the file was changed.");
  }
}

/** What is wrong with a copy that was just made, or null. The names of the files in a ZIP can be read as they are. */
export function problemWith(copy: Buffer): string | null {
  const missing = MUST_HOLD.filter((name) => !copy.includes(name));
  if (missing.length > 0) return `The copy is not complete. Missing: ${missing.join(", ")}.`;
  if (copy.length > MOST_BYTES) return "The copy is too big for GitHub now. It needs another place to be kept.";
  return null;
}

/** This repo is public, so no copy may ever be saved inside it, locked or not. */
export function isInsideRepo(folder: string, repo = resolve(import.meta.dirname, "..")): boolean {
  let real = resolve(folder);
  while (!existsSync(real)) real = dirname(real);
  return !relative(realpathSync(repo), realpathSync(real)).startsWith("..");
}

function save(folder: string, key: string): string {
  loadKey(key);
  const temporary = mkdtempSync(join(tmpdir(), "ancestra-backup-"));
  try {
    const plain = join(temporary, "copy.zip");
    // CONVEX_DEPLOY_KEY says which database: whoever runs this gives the key of the one to copy.
    const made = spawnSync("npx", ["convex", "export", "--include-file-storage", "--path", plain], { stdio: "inherit" });
    if (made.status !== 0 || !existsSync(plain)) throw new Error("Convex did not make a copy. What it said is above.");
    const copy = readFileSync(plain);
    const problem = problemWith(copy);
    if (problem) throw new Error(problem);
    const locked = lock(copy, key);
    if (!unlock(locked, key).equals(copy)) throw new Error("The locked copy does not open to the same data.");
    mkdirSync(folder, { recursive: true });
    const file = join(folder, `${new Date().toISOString().slice(0, 16).replace(":", "")}.locked`);
    writeFileSync(file, locked, { flag: "wx" });
    return file;
  } finally {
    // The readable copy never stays behind.
    rmSync(temporary, { recursive: true, force: true });
  }
}

function run([command, from, to]: string[]): string {
  const key = process.env.BACKUP_KEY ?? "";
  if (command === "new-key") return newKey();
  if (command === "save" && from) {
    if (isInsideRepo(from)) throw new Error("Save copies outside this folder. This repo is public.");
    const file = save(from, key);
    return `Saved ${basename(file)}: ${Math.ceil(readFileSync(file).length / 1024)} KB, locked, and it opens again.`;
  }
  if (command === "open" && from && to) {
    if (isInsideRepo(to)) throw new Error("Open copies outside this folder. This repo is public.");
    writeFileSync(to, unlock(readFileSync(from), key), { flag: "wx", mode: 0o600 });
    return `Opened into ${to}. It holds everyone's accounts, so delete it when you are done.`;
  }
  throw new Error("Use: npm run backup new-key, npm run backup save <folder>, or npm run backup open <locked file> <new file.zip>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
