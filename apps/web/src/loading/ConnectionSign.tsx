import { useConvexConnectionState } from "convex/react";
import { useEffect, useState } from "react";
import { connectionIs } from "./newVersion";

/** A short gap is mended before anybody notices, so the sign waits this long. */
export const SAY_AFTER = 3_000;

const css = `
.anc-connection { position: fixed; z-index: 95; top: calc(66px + env(safe-area-inset-top, 0px)); left: 50%; display: flex; align-items: center; gap: 9px; width: max-content; max-width: calc(100vw - 24px); margin: 0; padding: 7px 16px; border-radius: 99px; background: var(--anc-wood), var(--anc-rim-dark); box-shadow: 0 0 0 1.5px var(--anc-rim-gold), 0 4px 12px rgba(0, 0, 0, 0.45); color: var(--anc-color-gold-bright); font: 700 0.92rem/1.3 var(--anc-font-body); transform: translateX(-50%); animation: anc-connection-in 240ms ease-out both; pointer-events: none; }
.anc-connection i { width: 9px; height: 9px; border-radius: 50%; background: var(--anc-gold); animation: anc-connection-dot 1.2s ease-in-out infinite alternate; }
@keyframes anc-connection-in { from { opacity: 0; } }
@keyframes anc-connection-dot { from { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) { .anc-connection, .anc-connection i { animation: none; } }
`;

/** Small and calm: what is on the screen stays there, and the game connects again by itself. */
export function ConnectionSignView() {
  return (
    <p className="anc-connection" role="status">
      <style>{css}</style>
      <i aria-hidden="true" />
      No connection. Trying again…
    </p>
  );
}

/**
 * Shows when the connection to the server is gone. The database client connects again by itself, and sends a choice
 * that was on its way once more without it ever counting twice, so there is nothing for the player to do.
 */
export function ConnectionSign() {
  const { isWebSocketConnected } = useConvexConnectionState();
  const [isLong, setIsLong] = useState(false);
  useEffect(() => connectionIs(isWebSocketConnected), [isWebSocketConnected]);
  useEffect(() => {
    if (isWebSocketConnected) return;
    const timer = setTimeout(() => setIsLong(true), SAY_AFTER);
    return () => {
      clearTimeout(timer);
      setIsLong(false);
    };
  }, [isWebSocketConnected]);
  return isLong && !isWebSocketConnected ? <ConnectionSignView /> : null;
}
