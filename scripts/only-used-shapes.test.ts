import { parseAst } from "vite";
import { expect, test } from "vitest";
import { onlyWhenUsed } from "./only-used-shapes.ts";

const changed = (code: string) => onlyWhenUsed(code, parseAst(code).body as unknown as Parameters<typeof onlyWhenUsed>[1]);

test("a value made by a call is only made when it is used, and means the same", () => {
  const code = 'const id = z.string().regex(/a/);\nexport const SIZE = 3, thing = z.object({ id: id.optional() });\nexport const make = () => z.string();';
  const out = changed(code);
  expect(out).toBe(
    'const id = /* @__PURE__ */ (() => z.string().regex(/a/))();\nexport const SIZE = 3, thing = /* @__PURE__ */ (() => z.object({ id: id.optional() }))();\nexport const make = () => z.string();',
  );
});

test("a file without such values stays as it is", () => {
  const code = "export const LIST = [1, 2];\nexport function first() {\n  return LIST[0];\n}";
  expect(changed(code)).toBe(code);
});
