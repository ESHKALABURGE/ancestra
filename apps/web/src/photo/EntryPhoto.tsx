import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { ConfirmButton } from "../screens/ConfirmButton";
import { CorePixelIcon } from "../screens/coreScreenStyles";
import { useSending } from "../screens/useSending";
import { shrinkPhoto } from "./shrinkPhoto";

type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];
/** What it needs to know of an entry. Every entry in the feed fits. */
export type PhotoEntry = Pick<FeedEntry, "id" | "task" | "mine" | "removed" | "photoAddedAt">;

/** Photos opened since the page was loaded, so that looking twice does not send one twice. Gone when the page closes. */
const opened = new Map<string, string>();

/** Adds or replaces the photo of one entry. It is made small in the browser first. */
function useAddPhoto(entryId: PhotoEntry["id"]) {
  const add = useMutation(api.photos.add);
  const { message, sending, send } = useSending();
  const [added, setAdded] = useState(false);
  const choose = (file: Blob) =>
    send(async () => {
      await add({ entryId, photo: await shrinkPhoto(file) });
      setAdded(true);
    });
  return { message, sending, added, choose };
}

/** A button that lets the player choose a photo. A phone offers the camera there too. */
function PickPhoto({ name, className, disabled, onChoose, children }: { name: string; className?: string; disabled: boolean; onChoose: (file: Blob) => void; children: ReactNode }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          // Emptied, so that choosing the same photo again counts as a choice too.
          currentTarget.value = "";
          if (file) onChoose(file);
        }}
      />
      <button type="button" className={className ?? "anc-button anc-button--secondary"} disabled={disabled} aria-label={name} onClick={() => picker.current?.click()}>
        {children}
      </button>
    </>
  );
}

const Camera = () => <CorePixelIcon name="camera" scale={1} />;

/** Beside what was just logged: "Add photo", and once that is done, that it is there. The Feed is where it can be changed. */
export function AddPhoto({ entryId, task }: { entryId: PhotoEntry["id"]; task: string }) {
  const { message, sending, added, choose } = useAddPhoto(entryId);
  if (added) {
    return (
      <span className="anc-photo-added" role="status">
        <Camera />
        <span>Photo added</span>
      </span>
    );
  }
  return (
    <>
      <PickPhoto name={`Add a photo to ${task}`} className="anc-button anc-button--secondary anc-button--small anc-photo-add" disabled={sending} onChoose={choose}>
        <Camera />
        <span>{sending ? "Saving…" : "Add photo"}</span>
      </PickPhoto>
      {message && (
        <span className="anc-photo-error" role="status">
          {message}
        </span>
      )}
    </>
  );
}

/** Beside a row of the Feed: a camera to add a photo to your own entry, or a gold one on an entry that has a photo, which opens it. */
export function PhotoMark({ entry, onOpen }: { entry: PhotoEntry; onOpen: () => void }) {
  const { message, sending, choose } = useAddPhoto(entry.id);
  if (entry.photoAddedAt !== undefined) {
    return (
      <button type="button" className="anc-photo-mark" aria-label={`See the photo of ${entry.task}`} aria-haspopup="dialog" onClick={onOpen}>
        <span className="anc-photo-mark__in">
          <Camera />
        </span>
      </button>
    );
  }
  if (!entry.mine || entry.removed) return null;
  return (
    <>
      <PickPhoto name={`Add a photo to ${entry.task}`} className="anc-photo-mark anc-photo-mark--add" disabled={sending} onChoose={choose}>
        <span className="anc-photo-mark__in">
          <Camera />
        </span>
      </PickPhoto>
      {message && (
        <span className="anc-photo-error" role="status">
          {message}
        </span>
      )}
    </>
  );
}

/** The address of the photo of an entry, which works on this page only. It is fetched as soon as the entry is opened. */
function usePhotoAddress({ id, photoAddedAt }: PhotoEntry) {
  const fetchPhoto = useAction(api.photos.open);
  const { message, send } = useSending();
  // A photo that was replaced has another key, so the old one is never shown in its place.
  const key = photoAddedAt === undefined ? null : `${id} ${photoAddedAt}`;
  const [, drawAgain] = useState(key);
  useEffect(() => {
    if (key === null || opened.has(key)) return;
    send(async () => {
      const photo = await fetchPhoto({ entryId: id });
      if (!photo) throw new ConvexError("This photo is not there any more.");
      opened.set(key, URL.createObjectURL(new Blob([photo], { type: "image/jpeg" })));
      drawAgain(key);
    });
    // Only another photo is a reason to fetch again.
  }, [key]);
  return { address: key === null ? undefined : opened.get(key), message };
}

/** The photo of an opened entry. Its owner can add, replace or delete it here. */
export function EntryPhoto({ entry }: { entry: PhotoEntry }) {
  const { task, mine, removed, photoAddedAt } = entry;
  const has = photoAddedAt !== undefined;
  const mayChange = mine && !removed;
  const looking = usePhotoAddress(entry);
  const adding = useAddPhoto(entry.id);
  const remove = useMutation(api.photos.remove);
  const removing = useSending();
  const busy = adding.sending || removing.sending;
  if (!has && !mayChange) return null;
  return (
    <div className="anc-photo">
      {has && (
        <div className="anc-photo__frame">
          {looking.address ? <img src={looking.address} alt={`Photo of ${task}`} /> : <p>{looking.message ?? "Loading…"}</p>}
        </div>
      )}
      {mayChange && (
        <div className="anc-photo__change">
          <PickPhoto name={`${has ? "Replace the photo of" : "Add a photo to"} ${task}`} className="anc-button anc-button--secondary anc-button--small" disabled={busy} onChoose={adding.choose}>
            <Camera />
            {adding.sending ? "Saving…" : has ? "Replace" : "Add photo"}
          </PickPhoto>
          {has && (
            <ConfirmButton
              label="Delete photo"
              size="small"
              spokenName={`Delete the photo of ${task}`}
              question="Delete this photo for everyone? The task stays."
              yes="Yes, delete it"
              disabled={busy}
              onConfirm={() => removing.send(() => remove({ entryId: entry.id }))}
            />
          )}
        </div>
      )}
      <p role="status">{adding.message ?? removing.message}</p>
    </div>
  );
}
