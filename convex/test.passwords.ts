import { hashPassword as scramble, verifyPassword } from "password-hash-wasm/argon2id";

// Scrambling a password is slow on purpose. All made-up players have the same password, so in tests it is scrambled for
// real once for each test file, and players after the first get the same result. Checking a password at sign-in is
// always the real thing. Only vitest.config.ts puts this file in the place of the real one.
const scrambled = new Map<string, Promise<string>>();

export function hashPassword(password: string): Promise<string> {
  let result = scrambled.get(password);
  if (!result) scrambled.set(password, (result = scramble(password)));
  return result;
}
export { verifyPassword };
