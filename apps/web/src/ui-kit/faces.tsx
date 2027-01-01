import { createContext, memo, useContext, useEffect, useMemo, type ReactNode } from "react";

/** Somebody who plays, as the server sends them. */
export interface KnownFace {
  name: string;
  picture?: ArrayBuffer;
}
interface Face {
  /** Their place in the order everybody is shown in, which gives their colour. */
  turn: number;
  /** The address of their picture in this browser. Left out when they chose none. */
  src?: string;
}

const Faces = createContext<ReadonlyMap<string, Face>>(new Map());

/** Gives every face on the page its picture. Two players with the same name both keep the letter, so a face is never the wrong one. */
export function FacesProvider({ people, children }: { people: readonly KnownFace[] | null | undefined; children: ReactNode }) {
  const faces = useMemo(() => {
    const names = (people ?? []).map(({ name }) => name);
    return new Map<string, Face>(
      (people ?? []).map(({ name, picture }, turn) => {
        const known = picture && names.indexOf(name) === names.lastIndexOf(name);
        return [name, { turn, ...(known && { src: URL.createObjectURL(new Blob([picture], { type: "image/jpeg" })) }) }];
      }),
    );
  }, [people]);
  useEffect(() => () => faces.forEach(({ src }) => src && URL.revokeObjectURL(src)), [faces]);
  return <Faces.Provider value={faces}>{children}</Faces.Provider>;
}

export const useFace = (name: string | undefined): Face | undefined => useContext(Faces).get(name ?? "");

/** The first letter of a name, or a question mark. */
export function initialOf(name: string | undefined): string {
  const first = name?.trim().charAt(0);
  return first ? first.toUpperCase() : "?";
}

/** What fills a round frame that stands for a player: their picture, or the first letter of their name. */
export const FaceOf = memo(function FaceOf({ name }: { name: string | undefined }) {
  const src = useFace(name)?.src;
  return src ? <img className="anc-faceimg" src={src} alt="" draggable={false} /> : <>{initialOf(name)}</>;
});
