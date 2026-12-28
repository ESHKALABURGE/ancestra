import { cx } from "../ui-kit/cx";

/** A creature's family tree, as an icon: a tree with its roots. */
export function TreeIcon() {
  return (
    <svg className="anc-treeicon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1.5a5 5 0 0 1 4.7 3.3 4.2 4.2 0 0 1 1.6 8.1c-1.3.6-2.9.4-4-.4l-.7 1v3c.6 1.7 2.7 2.2 6 3.2l-.6 1.9c-2.6-.6-4.6-1.2-5.9-2.3v3.2h-2.2v-3.2c-1.3 1.1-3.3 1.7-5.9 2.3l-.6-1.9c3.3-1 5.4-1.5 6-3.2v-3l-.7-1c-1.1.8-2.7 1-4 .4a4.2 4.2 0 0 1 1.6-8.1A5 5 0 0 1 12 1.5Z" />
    </svg>
  );
}

/** Opens the tree of a creature. */
export function TreeButton({ of, className, onPress }: { of: string; className?: string; onPress: () => void }) {
  return (
    <button type="button" className={cx("anc-round anc-treebtn", className)} aria-label={`Family tree of ${of}`} title="Family tree" onClick={onPress}>
      <TreeIcon />
    </button>
  );
}
