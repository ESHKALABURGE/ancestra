/** Names of skills this long are written a little smaller on a card, so that they fit on it whole (creatureLook.ts). */
const LONG = 18;

export const isLongName = (name: string): boolean => name.length >= LONG;
