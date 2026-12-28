import { cx } from "../ui-kit/cx";
import { CorePixelIcon } from "./coreScreenStyles";
import { skillGlyph } from "./skillNames";

// Placeholder paintings, see skillArtPlaceholder/README.md. A skill without one shows its pixel icon.
const PAINTINGS = import.meta.glob<string>("./skillArtPlaceholder/*.webp", { eager: true, query: "?url", import: "default" });

/** The placeholder painting of a skill, if there is one. */
export const placeholderPainting = (id: string): string | undefined => PAINTINGS[`./skillArtPlaceholder/${id}.webp`];

/** What fills a tile or a medal of a skill. It says nothing: the name stands next to it. */
export function SkillPicture({ id }: { id: string }) {
  const src = placeholderPainting(id);
  return src ? (
    <img src={src} alt="" draggable={false} />
  ) : (
    <span className="anc-skillpic" aria-hidden="true">
      <CorePixelIcon name={skillGlyph(id)} scale={3} />
    </span>
  );
}

/** A skill as a small square medal. Grey until something of it is done today, then with a green tick. */
export function SkillMedal({ id, done, off }: { id: string; done?: boolean; off?: boolean }) {
  return (
    <span className={cx("anc-medal", off && "anc-medal--off")} aria-hidden="true">
      <span className="anc-medal__in">
        <SkillPicture id={id} />
      </span>
      {done && (
        <span className="anc-medal__tick">
          <CorePixelIcon name="check" scale={1} />
        </span>
      )}
    </span>
  );
}
