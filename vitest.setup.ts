// Runs before every test file. In the environment the server tests use, two basic types stand behind a slow stand-in
// that only makes "is this one of them?" also say yes to those of Node.js. The same answer, given straight, is a lot
// faster, and the database asks it for every value it reads or saves.
const everywhere = globalThis as unknown as Record<string, typeof Uint8Array | typeof ArrayBuffer>;
const ofNode = { Uint8Array: Object.getPrototypeOf(Buffer) as typeof Uint8Array, ArrayBuffer: Buffer.alloc(0).buffer.constructor as typeof ArrayBuffer };

for (const name of ["Uint8Array", "ArrayBuffer"] as const) {
  const type = everywhere[name].prototype.constructor as typeof Uint8Array | typeof ArrayBuffer;
  if (type === everywhere[name]) continue;
  const isOne = Function.prototype[Symbol.hasInstance];
  Object.defineProperty(type, Symbol.hasInstance, {
    configurable: true,
    value(this: unknown, value: unknown) {
      return isOne.call(this, value) || (this === type && isOne.call(ofNode[name], value));
    },
  });
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: type });
}
