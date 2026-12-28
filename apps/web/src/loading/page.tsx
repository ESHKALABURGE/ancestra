import { useEffect, useState, type ComponentType } from "react";
import { Loading } from "../ui-kit";
import { keepTrying } from "./keepTrying";
import { pieceMissing } from "./newVersion";

export type Page<P> = ComponentType<P> & {
  /** Fetches the code of the page, once. It is safe to call this as often as you like. */
  load: () => Promise<void>;
};

/**
 * A page whose code is fetched when somebody needs it, and not before. Usually it is there already, because the likely
 * next pages are fetched early (`fetchAhead`). If not, the page says that it is loading, inside the frame and the menu
 * that stay. A page without that frame brings what to show `meanwhile`. A piece that does not come is asked for again
 * until it does.
 */
export function page<P extends object>(fetchCode: () => Promise<ComponentType<P>>, Meanwhile: ComponentType = Loading): Page<P> {
  let Ready: ComponentType<P> | undefined;
  let loading: Promise<void> | undefined;
  const load = () => (loading ??= keepTrying(fetchCode, { onMissed: () => void pieceMissing() }).then((code) => void (Ready = code)));
  function LaterPage(props: P) {
    const [, drawAgain] = useState(false);
    const isReady = Ready !== undefined;
    useEffect(() => {
      if (isReady) return;
      let isHere = true;
      void load().then(() => isHere && drawAgain(true));
      return () => {
        isHere = false;
      };
    }, [isReady]);
    return Ready ? <Ready {...props} /> : <Meanwhile />;
  }
  return Object.assign(LaterPage, { load });
}

const quietMoment = () =>
  new Promise<void>((resolve) => (typeof requestIdleCallback === "function" ? requestIdleCallback(() => resolve(), { timeout: 2_000 }) : setTimeout(resolve, 300)));

/** Whether something on the page is still on its way: what it shows, or one of its pictures. */
const onItsWay = () => Boolean(document.querySelector?.(".anc-loading")) || [...(document.images ?? [])].some((image) => !image.complete && image.loading !== "lazy");

/** Waits until the page is finished and every picture on it is there, but never longer than this. */
export async function picturesDone(longest = 30_000): Promise<void> {
  const until = Date.now() + longest;
  while (Date.now() < until && onItsWay()) await new Promise((resolve) => setTimeout(resolve, 200));
}

/** Fetches the pages the player will likely open next, one after the other, once the page they are on is finished. */
export async function fetchAhead(pages: readonly Pick<Page<never>, "load">[]): Promise<void> {
  await picturesDone();
  for (const next of pages) {
    await quietMoment();
    await next.load();
  }
}

/** Fetches pictures that will be needed soon, one after the other, so they never hold up one that is needed now. */
export async function picturesAhead(addresses: readonly string[]): Promise<void> {
  for (const address of addresses) {
    await picturesDone();
    await new Promise<void>((resolve) => {
      const image = new Image();
      image.onload = image.onerror = () => resolve();
      image.src = address;
    });
  }
}
