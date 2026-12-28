/** A file nobody can read by opening it: a boss (#201) or a whole world (#520). Scrambled with AES-256-GCM, which also notices any change to it. */
export interface SealedFile {
  sealed: "aes-256-gcm";
  iv: string;
  data: string;
}

/** Bytes as plain text (base64). */
export const fromBytes = (bytes: Uint8Array) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
/** Reads text made by `fromBytes`. */
export const toBytes = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

export const newKey = () => fromBytes(crypto.getRandomValues(new Uint8Array(32)));

function loadKey(key: string) {
  const bytes = toBytes(key.trim());
  if (bytes.length !== 32) throw new Error("The key is not the right length. Make one with: npm run boss new-key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** The key this deployment opens every sealed file with. For server code only: never send or log it. */
export function sealedFileKey(): string {
  const key = process.env.BOSS_FILE_KEY;
  if (!key) throw new Error("BOSS_FILE_KEY is not set in this Convex deployment's private settings.");
  return key;
}

export async function seal(content: unknown, key: string): Promise<SealedFile> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = new TextEncoder().encode(JSON.stringify(content));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await loadKey(key), text);
  return { sealed: "aes-256-gcm", iv: fromBytes(iv), data: fromBytes(new Uint8Array(data)) };
}

export async function unseal(file: SealedFile, key: string): Promise<unknown> {
  const loaded = await loadKey(key);
  let text: ArrayBuffer;
  try {
    text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(file.iv) }, loaded, toBytes(file.data));
  } catch {
    // Says nothing about what is inside.
    throw new Error("This sealed file cannot be opened: the key is wrong, or the file was changed.");
  }
  return JSON.parse(new TextDecoder().decode(text));
}
