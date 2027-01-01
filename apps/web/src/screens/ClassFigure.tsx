import { CreatureSprite, DEFAULT_CLASS_PARTS, isRootClassId } from "../ui-kit";

/** One of the six classes as it looks with its own four parts. Its size comes from the page, as `--anc-fig`. */
export function ClassFigure({ classId, name, still }: { classId: string; name: string; still?: boolean }) {
  return (
    <span className="anc-fig">
      <span className="anc-ob-shadow" aria-hidden="true" />
      <CreatureSprite
        classId={classId}
        parts={isRootClassId(classId) ? DEFAULT_CLASS_PARTS[classId] : []}
        scale={4}
        animate={still ? "none" : "idle"}
        showShadow={false}
        label={name}
      />
    </span>
  );
}
