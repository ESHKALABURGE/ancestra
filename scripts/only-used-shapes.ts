// The website uses the lists and numbers of packages/contracts, but checks no data with its shapes: the server does.
// To the program that builds the website, making a shape looks like it might do something, so it would send all of them,
// and the whole checking library with them. This tells it that an unused one can stay out. What is used works as before.
import type { Plugin } from "vite";

type Placed = { start: number; end: number };
interface Declared {
  type: string;
  declaration?: Declared | null;
  declarations?: { init?: (Placed & { type: string }) | null }[];
}

/** Writes each value a file makes with a call, such as `z.object(...)`, so that it is only made when it is used. */
export function onlyWhenUsed(code: string, body: readonly Declared[]): string {
  const calls = body
    .map((one) => (one.type === "ExportNamedDeclaration" ? one.declaration : one))
    .flatMap((one) => (one?.type === "VariableDeclaration" ? (one.declarations ?? []) : []))
    .flatMap(({ init }) => (init?.type === "CallExpression" ? [init] : []));
  let out = code;
  for (const { start, end } of calls.reverse()) out = `${out.slice(0, start)}/* @__PURE__ */ (() => ${out.slice(start, end)})()${out.slice(end)}`;
  return out;
}

export const onlyUsedShapes = (): Plugin => ({
  name: "ancestra:only-used-shapes",
  apply: "build",
  transform: {
    filter: { id: /\/packages\/contracts\/src\/[^/]+\.ts$/ },
    handler(code) {
      return { code: onlyWhenUsed(code, this.parse(code, { lang: "ts" }).body as unknown as Declared[]), map: null };
    },
  },
});
