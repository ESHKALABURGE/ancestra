import { useSyncExternalStore } from "react";
import { LOOKS, type Look } from "./looks";
import { PHONE_MAX_WIDTH } from "./styles";

// Which of the two looks this browser shows. The choice belongs to the device, like the sound: it is kept here and never
// on the server. Until somebody chooses, a phone is dark and anything wider is cream.
// index.html does the same in its head, before anything is drawn, so no other look flashes up first.

export const LOOK_KEY = "ancestra.look";
const PHONE = `(max-width: ${PHONE_MAX_WIDTH})`;

/** A choice this browser refused to save. It holds until the app is closed. */
let unsaved: Look | null = null;
const listeners = new Set<() => void>();

const isLook = (value: unknown): value is Look => LOOKS.includes(value as Look);
const phone = () => (typeof window === "undefined" ? undefined : window.matchMedia?.(PHONE));

function chosen(): Look | null {
  if (unsaved) return unsaved;
  try {
    const kept = localStorage.getItem(LOOK_KEY);
    return isLook(kept) ? kept : null;
  } catch {
    return null;
  }
}

export const currentLook = (): Look => chosen() ?? (phone()?.matches ? "dark" : "cream");

const show = () => {
  if (typeof document !== "undefined") document.documentElement.dataset.look = currentLook();
  listeners.forEach((listener) => listener());
};

export function chooseLook(look: Look) {
  unsaved = null;
  try {
    localStorage.setItem(LOOK_KEY, look);
  } catch {
    unsaved = look;
  }
  show();
}

/** Shows the look, and keeps it right when the window becomes as narrow as a phone or another tab chooses. */
export function startLook(): () => void {
  show();
  const width = phone();
  width?.addEventListener?.("change", show);
  if (typeof window !== "undefined") window.addEventListener("storage", show);
  return () => {
    width?.removeEventListener?.("change", show);
    if (typeof window !== "undefined") window.removeEventListener("storage", show);
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The look, for a screen that is drawn again when it changes. */
export const useLook = () => useSyncExternalStore(subscribe, currentLook, currentLook);
