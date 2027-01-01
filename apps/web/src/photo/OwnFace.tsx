import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { FACE_MAX_BYTES, FACE_SIDE } from "../../../../packages/game-rules/src/photo.ts";
import { CorePixelIcon } from "../screens/coreScreenStyles";
import { Over } from "../screens/Over";
import { useSending } from "../screens/useSending";
import { Button, FaceOf, useFace } from "../ui-kit";
import { openInBrowser, type OpenPhoto } from "./shrinkPhoto";
import { withoutNotes } from "./takenAt";

/** The square picture as it is sent: as good as fits, and nothing but the picture (takenAt.ts). */
export async function facePicture({ save }: Pick<OpenPhoto, "save">): Promise<ArrayBuffer> {
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const jpeg = await save(FACE_SIDE, FACE_SIDE, quality);
    if (jpeg.size <= FACE_MAX_BYTES) return withoutNotes(new Uint8Array(await jpeg.arrayBuffer())).buffer;
  }
  throw new ConvexError("That photo could not be made small enough. Try another one.");
}

/**
 * Your own face on your profile. Pressing it lets you choose a photo, and a phone offers the camera there too. Once you
 * have one, it first asks whether you want another or none.
 */
export function OwnFace({ name }: { name: string }) {
  const chosen = useFace(name)?.src !== undefined;
  const choose = useMutation(api.faces.choose);
  const remove = useMutation(api.faces.remove);
  const { message, sending, send } = useSending();
  const [asking, setAsking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          // Emptied, so that choosing the same photo again counts as a choice too.
          if (file) send(async () => choose({ picture: await facePicture(await openInBrowser(file, true)) }));
          currentTarget.value = "";
        }}
      />
      <button type="button" className="anc-profile__avatar anc-profile__avatar--own" disabled={sending} aria-label={chosen ? "Change your photo" : "Add your photo"} title={chosen ? "Change your photo" : "Add your photo"} onClick={() => (chosen ? setAsking(true) : picker.current?.click())}>
        <FaceOf name={name} />
        <span className="anc-profile__camera" aria-hidden="true">
          <CorePixelIcon name="camera" scale={1} />
        </span>
      </button>
      {asking && (
        <Over label="Your photo" className="anc-face-sheet" onClose={() => setAsking(false)}>
          <FaceOf name={name} />
          <Button
            variant="primary"
            onClick={() => {
              setAsking(false);
              picker.current?.click();
            }}
          >
            New photo
          </Button>
          <Button
            onClick={() => {
              setAsking(false);
              send(() => remove({}));
            }}
          >
            Remove
          </Button>
        </Over>
      )}
      {message && (
        <p className="anc-profile__face-said" role="status">
          {message}
        </p>
      )}
    </>
  );
}
