import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { ConfirmButton } from "../screens/ConfirmButton";
import { CorePixelIcon } from "../screens/coreScreenStyles";
import { useSending } from "../screens/useSending";
import { PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { shrinkPhoto } from "./shrinkPhoto";
import { takenAt, takenWords } from "./takenAt";

type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];
/** What it needs to know of an entry. Every entry in the feed fits. */
export type PhotoEntry = Pick<FeedEntry, "id" | "task" | "mine" | "removed" | "photoAddedAt" | "secondPhotoAddedAt" | "photoTakenAt" | "secondPhotoTakenAt">;

/** An entry has room for two photos, each in a place of its own, so one can go or change while the other stays. */
const PLACES = [1, 2] as const;
type Place = (typeof PLACES)[number];

export interface Photo {
  place: Place;
  addedAt: number;
  /** When it was taken, as far as the file said so. */
  takenAt?: number;
}
/** The photos an entry has, in the order of their places. */
export const photosOf = (entry: Pick<PhotoEntry, "photoAddedAt" | "secondPhotoAddedAt" | "photoTakenAt" | "secondPhotoTakenAt">): Photo[] =>
  [
    { addedAt: entry.photoAddedAt, takenAt: entry.photoTakenAt },
    { addedAt: entry.secondPhotoAddedAt, takenAt: entry.secondPhotoTakenAt },
  ].flatMap(({ addedAt, takenAt }, at) => (addedAt === undefined ? [] : [{ place: PLACES[at], addedAt, ...(takenAt === undefined ? {} : { takenAt }) }]));

const freePlaces = (taken: readonly Place[]) => PLACES.filter((place) => !taken.includes(place));

/**
 * Saves photos one after the other, each in its own place, and says how many were saved. One that fails does not stop
 * the rest and takes nothing away. When all of them fail, it fails with the reason of the first.
 */
export async function saveEach<Item>(items: readonly Item[], save: (item: Item) => Promise<unknown>): Promise<{ saved: Item[]; failed: number }> {
  const saved: Item[] = [];
  let why: unknown;
  for (const item of items) {
    try {
      await save(item);
      saved.push(item);
    } catch (error) {
      why ??= error;
    }
  }
  if (saved.length === 0 && items.length > 0) throw why;
  return { saved, failed: items.length - saved.length };
}

/** What to say after photos were chosen, when not all of them are there now. */
export const notAllSaid = ({ failed, tooMany }: { failed: number; tooMany: boolean }) =>
  failed > 0 ? "One photo is saved. The other one did not make it, so try that one again." : tooMany ? "Two photos fit. The first ones are saved." : undefined;

/** Adds or replaces photos of one entry. They are made small in the browser first. */
function useAddPhoto(entryId: PhotoEntry["id"]) {
  const add = useMutation(api.photos.add);
  const { message, sending, send } = useSending();
  const [said, setSaid] = useState<string>();
  /** The places this button has filled. */
  const [added, setAdded] = useState<readonly Place[]>([]);
  const choose = (files: readonly Blob[], places: readonly Place[]) => {
    setSaid(undefined);
    send(async () => {
      const chosen = places.slice(0, files.length).map((place, at) => ({ place, file: files[at] }));
      const { saved, failed } = await saveEach(chosen, async ({ place, file }) => {
        // Read before the photo is made small, because nothing but the picture is left after that.
        const taken = await takenAt(file);
        return add({ entryId, photo: await shrinkPhoto(file), place, ...(taken === undefined ? {} : { takenAt: taken }) });
      });
      setAdded((before) => [...new Set([...before, ...saved.map(({ place }) => place)])]);
      setSaid(notAllSaid({ failed, tooMany: files.length > chosen.length }));
    });
  };
  return { message: message ?? said, sending, added, choose };
}

/** A button that lets the player choose a photo, or two at once while there is room for two. A phone offers the camera there too. */
function PickPhoto({
  name,
  className,
  disabled,
  places,
  onChoose,
  children,
}: {
  name: string;
  className?: string;
  disabled: boolean;
  /** Where what is chosen goes, in order. */
  places: readonly Place[];
  onChoose: (files: readonly Blob[], places: readonly Place[]) => void;
  children: ReactNode;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple={places.length > 1}
        hidden
        onChange={({ currentTarget }) => {
          const files = [...(currentTarget.files ?? [])];
          // Emptied, so that choosing the same photo again counts as a choice too.
          currentTarget.value = "";
          if (files.length > 0) onChoose(files, places);
        }}
      />
      <button type="button" className={className ?? "anc-button anc-button--secondary anc-button--small"} disabled={disabled} aria-label={name} onClick={() => picker.current?.click()}>
        {children}
      </button>
    </>
  );
}

const Camera = () => <CorePixelIcon name="camera" scale={1} />;

/** Beside what was just logged: "Add photo", then that it is there and room for a second one. The Feed is where they can be changed. */
export function AddPhoto({ entryId, task }: { entryId: PhotoEntry["id"]; task: string }) {
  const { message, sending, added, choose } = useAddPhoto(entryId);
  const free = freePlaces(added);
  const one = added.length === 1;
  return (
    <>
      <span className="anc-photo-acts">
        {added.length > 0 && (
          <span className="anc-photo-added" role="status">
            <Camera />
            <span>{one ? "Photo added" : "2 photos added"}</span>
          </span>
        )}
        {free.length > 0 && (
          <PickPhoto name={`Add a ${one ? "second photo" : "photo"} to ${task}`} className="anc-button anc-button--secondary anc-button--small anc-photo-add" disabled={sending} places={free} onChoose={choose}>
            <Camera />
            <span>{sending ? "Saving…" : one ? "Add another" : "Add photo"}</span>
          </PickPhoto>
        )}
      </span>
      {message && (
        <span className="anc-photo-error" role="status">
          {message}
        </span>
      )}
    </>
  );
}

/** Photos fetched since the page was loaded, so that looking twice does not send one twice. Gone when the page closes. */
const fetched = new Map<string, Promise<string>>();
/** The same once they are here, to show at once. */
const opened = new Map<string, string>();
// A photo that was replaced has another key, so the old one is never shown in its place.
const keyOf = (id: PhotoEntry["id"], { place, addedAt }: Photo) => `${id} ${place} ${addedAt}`;

/** The address of a photo, which works on this page only. It is fetched as soon as it is wanted. */
function usePhotoAddress(id: PhotoEntry["id"], photo: Photo, wanted = true) {
  const fetchPhoto = useAction(api.photos.open);
  const { message, send } = useSending();
  const key = keyOf(id, photo);
  const [, drawAgain] = useState<string>();
  useEffect(() => {
    if (!wanted || opened.has(key)) return;
    send(async () => {
      if (!fetched.has(key)) {
        const coming = fetchPhoto({ entryId: id, place: photo.place }).then((file) => {
          if (!file) throw new ConvexError("This photo is not there any more.");
          const address = URL.createObjectURL(new Blob([file], { type: "image/jpeg" }));
          opened.set(key, address);
          return address;
        });
        // One that failed is asked for again the next time.
        coming.catch(() => fetched.delete(key));
        fetched.set(key, coming);
      }
      await fetched.get(key);
      drawAgain(key);
    });
    // Only another photo is a reason to fetch again.
  }, [key, wanted]);
  return { address: opened.get(key), message };
}

/** True from the moment something came near the screen. A browser that cannot tell counts everything as near. */
function useNear() {
  const ref = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const watcher = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && setNear(true), { rootMargin: "150px" });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [near]);
  return { ref, near };
}

/** A photo as a small picture in a row, or a gold camera until it is here. */
function SmallPhoto({ id, photo, near }: { id: PhotoEntry["id"]; photo: Photo; near: boolean }) {
  const { address } = usePhotoAddress(id, photo, near);
  return <span className="anc-photo-mark__in">{address ? <img src={address} alt="" /> : <Camera />}</span>;
}

/** Beside a row of the Feed: a camera to add photos to your own entry, or the photos it has as small pictures, which open it. */
export function PhotoMark({ entry, onOpen }: { entry: PhotoEntry; onOpen: () => void }) {
  const { message, sending, choose } = useAddPhoto(entry.id);
  const { ref, near } = useNear();
  const photos = photosOf(entry);
  const said = message && (
    <span className="anc-photo-error" role="status">
      {message}
    </span>
  );
  if (photos.length > 0) {
    return (
      <>
        <button ref={ref} type="button" className="anc-photo-mark" aria-label={`See the ${photos.length > 1 ? "photos" : "photo"} of ${entry.task}`} aria-haspopup="dialog" onClick={onOpen}>
          {photos.map((photo) => (
            <SmallPhoto key={photo.place} id={entry.id} photo={photo} near={near} />
          ))}
        </button>
        {said}
      </>
    );
  }
  if (!entry.mine || entry.removed) return null;
  return (
    <>
      <PickPhoto name={`Add a photo to ${entry.task}`} className="anc-photo-mark anc-photo-mark--add" disabled={sending} places={PLACES} onChoose={choose}>
        <span className="anc-photo-mark__in">
          <Camera />
        </span>
      </PickPhoto>
      {said}
    </>
  );
}

/** One photo as large as it is, over everything. It scrolls when it is longer than the screen, as the picture of an app is. */
function FullPhoto({ address, name, onClose }: { address: string; name: string; onClose: () => void }) {
  const cross = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    cross.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Tab") return;
      // Before the opened entry behind it hears it: this closes first, and there is nowhere else to go meanwhile.
      event.stopImmediatePropagation();
      event.preventDefault();
      if (event.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="anc-photo-full" role="dialog" aria-modal="true" aria-label={name} onClick={onClose}>
      <button ref={cross} type="button" className="anc-round anc-photo-full__close" aria-label="Close the photo" onClick={onClose}>
        <PixelIcon name="close" scale={1} />
      </button>
      <img src={address} alt={name} onClick={(event) => event.stopPropagation()} />
    </div>
  );
}

/** One photo of an opened entry, whole, with what its owner can do with it. A press shows it full size. */
function LargePhoto({ entry, photo, which, mayChange }: { entry: PhotoEntry; photo: Photo; which: string; mayChange: boolean }) {
  const looking = usePhotoAddress(entry.id, photo);
  const adding = useAddPhoto(entry.id);
  const remove = useMutation(api.photos.remove);
  const removing = useSending();
  const [full, setFull] = useState(false);
  const busy = adding.sending || removing.sending;
  const name = `${which === "photo" ? "Photo" : `The ${which}`} of ${entry.task}`;
  return (
    <div className="anc-photo__one">
      {looking.address ? (
        <button type="button" className="anc-photo__frame" aria-label={`${name}, open full size`} aria-haspopup="dialog" onClick={() => setFull(true)}>
          <img src={looking.address} alt="" />
        </button>
      ) : (
        <div className="anc-photo__frame">
          <p>{looking.message ?? "Loading…"}</p>
        </div>
      )}
      {photo.takenAt !== undefined && (
        <p className="anc-quiet">
          <small>{takenWords(photo.takenAt, photo.addedAt)}</small>
        </p>
      )}
      {mayChange && (
        <div className="anc-photo__change">
          <PickPhoto name={`Replace the ${which} of ${entry.task}`} disabled={busy} places={[photo.place]} onChoose={adding.choose}>
            <Camera />
            {adding.sending ? "Saving…" : "Replace"}
          </PickPhoto>
          <ConfirmButton
            label="Delete photo"
            size="small"
            spokenName={`Delete the ${which} of ${entry.task}`}
            question="Delete this photo for everyone? The task stays."
            yes="Yes, delete it"
            disabled={busy}
            onConfirm={() => removing.send(() => remove({ entryId: entry.id, place: photo.place }))}
          />
        </div>
      )}
      <p role="status">{adding.message ?? removing.message}</p>
      {full && looking.address && <FullPhoto address={looking.address} name={name} onClose={() => setFull(false)} />}
    </div>
  );
}

/** The photos of an opened entry. Its owner can add, replace or delete them here, each on its own. */
export function EntryPhoto({ entry }: { entry: PhotoEntry }) {
  const photos = photosOf(entry);
  const mayChange = entry.mine && !entry.removed;
  const adding = useAddPhoto(entry.id);
  const free = freePlaces(photos.map(({ place }) => place));
  if (photos.length === 0 && !mayChange) return null;
  return (
    <div className={cx("anc-photo", photos.length > 1 && "anc-photo--two")}>
      {photos.map((photo, at) => (
        <LargePhoto key={photo.place} entry={entry} photo={photo} which={photos.length === 1 ? "photo" : at === 0 ? "first photo" : "second photo"} mayChange={mayChange} />
      ))}
      {mayChange && free.length > 0 && (
        <div className="anc-photo__change">
          <PickPhoto name={`Add a ${photos.length > 0 ? "second photo" : "photo"} to ${entry.task}`} disabled={adding.sending} places={free} onChoose={adding.choose}>
            <Camera />
            {adding.sending ? "Saving…" : photos.length > 0 ? "Add a second photo" : "Add photo"}
          </PickPhoto>
        </div>
      )}
      <p role="status">{adding.message}</p>
    </div>
  );
}
