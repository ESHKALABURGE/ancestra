/** A creature as the server sends it, as far as what it is called goes. */
export interface Called {
  /** The name its owner gave it. Left out until they give one. */
  name?: string;
  /** The name of its class. Null, or left out, while its class cannot be worked out. */
  className?: string | null;
}

/**
 * What a creature is called, on every screen: its class, or "Creature" while its class cannot be worked out. One
 * with a name of its own is called by it, with the class behind it, such as "Mossy (Emberoth)", so a name never
 * hides what a creature is. The server keeps round brackets out of names, so the class cannot be faked.
 */
export function creatureName({ name, className }: Called): string {
  const kind = className ?? "Creature";
  return name ? `${name} (${kind})` : kind;
}
