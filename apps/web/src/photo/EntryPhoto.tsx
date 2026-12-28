import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ConfirmButton } from "../screens/ConfirmButton";
import { useSending } from "../screens/useSending";
import { Button } from "../ui-kit";
import { shrinkPhoto } from "./shrinkPhoto";

type FeedEntry = NonNullable<FunctionReturnType<typeof api.feed.latest>>[number];
/** What it needs to know of an entry. Every entry in the feed fits. */
export type PhotoEntry = Pick<FeedEntry, "id" | "task" | "mine" | "removed" | "photoAddedAt">;

/** Photos opened since the page was loaded, so that looking twice does not send one twice. Gone when the page closes. */
const opened = new Map<string, string>();
const keyOf = ({ id, photoAddedAt }: PhotoEntry) => `${id} ${photoAddedAt}`;

/**
 * Everything a screen needs for the photo of one entry, without how it looks. `address` is the photo to show, once the
 * player opened it, and works on this page only.
 */
export function useEntryPhoto(entry: PhotoEntry) {
  const add = useMutation(api.photos.add);
  const remove = useMutation(api.photos.remove);
  const fetchPhoto = useAction(api.photos.open);
  const { message, sending, send } = useSending();
  // Which photo is open. A photo that was replaced has another key, so the old one is never shown in its place.
  const [open, setOpen] = useState<string | null>(null);
  const key = keyOf(entry);
  return {
    has: entry.photoAddedAt !== undefined,
    mayChange: entry.mine && !entry.removed,
    address: entry.photoAddedAt !== undefined && open === key ? opened.get(key) : undefined,
    message,
    sending,
    show: () =>
      send(async () => {
        if (!opened.has(key)) {
          const photo = await fetchPhoto({ entryId: entry.id });
          if (!photo) throw new ConvexError("This photo is not there any more.");
          opened.set(key, URL.createObjectURL(new Blob([photo], { type: "image/jpeg" })));
        }
        setOpen(key);
      }),
    hide: () => setOpen(null),
    choose: (file: Blob) => send(async () => add({ entryId: entry.id, photo: await shrinkPhoto(file) }), "Photo added."),
    remove: () => send(() => remove({ entryId: entry.id }), "Photo deleted."),
  };
}

/**
 * See, add, replace or delete the photo of one entry. Nothing is loaded before the player asks to see it.
 * Plain on purpose: how it looks is Jasper's to style.
 */
export function EntryPhoto({ entry }: { entry: PhotoEntry }) {
  const { has, mayChange, address, message, sending, show, hide, choose, remove } = useEntryPhoto(entry);
  const picker = useRef<HTMLInputElement>(null);
  if (!has && !mayChange) return null;
  return (
    <div>
      {has && (
        <Button size="small" disabled={sending} aria-expanded={address !== undefined} aria-label={`${address ? "Hide" : "See"} the photo of ${entry.task}`} onClick={address ? hide : show}>
          {address ? "Hide photo" : "See photo"}
        </Button>
      )}
      {mayChange && (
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
              if (file) choose(file);
            }}
          />
          <Button size="small" disabled={sending} aria-label={`${has ? "Replace the photo of" : "Add a photo to"} ${entry.task}`} onClick={() => picker.current?.click()}>
            {has ? "Replace photo" : "Add photo"}
          </Button>
        </>
      )}
      {mayChange && has && (
        <ConfirmButton
          label="Delete photo"
          spokenName={`Delete the photo of ${entry.task}`}
          question="Delete this photo for everyone? The task stays."
          yes="Yes, delete it"
          variant="danger"
          disabled={sending}
          onConfirm={remove}
        />
      )}
      <p role="status">{message}</p>
      {address && <img src={address} alt={`Photo of ${entry.task}`} style={{ maxWidth: "100%", height: "auto" }} />}
    </div>
  );
}
