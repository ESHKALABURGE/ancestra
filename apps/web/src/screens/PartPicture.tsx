import type { CSSProperties } from "react";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { getClassMeta, getPartVisualAsset, isCreatureClassId, lookupSkillVisual, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";

/** How a part looks, as the server sends it with its skill. */
export interface LooksLike {
  classId?: string | null;
  artAssetKey?: string | null;
  rarePartArtUrl?: string | null;
}

/** The picture of one body part in a small round setting, with a ring in the colour of its class. */
export function PartPicture({ part, skillId, look, isNew, className, style }: { part: BodyPart; skillId: string; look?: LooksLike | null; isNew?: boolean; className?: string; style?: CSSProperties }) {
  const classId = look?.classId ?? "wanderyn";
  // An ultra skill is of no class. In the practice world it borrows a picture, which says whose folder it is in.
  const folder = isCreatureClassId(classId) ? classId : (lookupSkillVisual(look?.artAssetKey ?? "")?.classId ?? classId);
  const src = look ? getPartVisualAsset(folder, part, look.artAssetKey ?? skillId, look.rarePartArtUrl) : null;
  return (
    <span className={cx("anc-bead", isNew && "anc-bead--new", className)} style={{ "--anc-bead-ring": getClassMeta(classId).color, ...style } as CSSProperties} aria-hidden="true">
      {src ? <img src={picture(src)} alt="" draggable={false} /> : <span>?</span>}
    </span>
  );
}
