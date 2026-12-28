import { ConvexError } from "convex/values";
import { describe, expect, test } from "vitest";
import { cleanMessage, describeError, isConnectionProblem, NO_CONNECTION, wordsForPlayer } from "./errorReport";

const where = { page: "world", now: new Date("2026-12-28T06:30:15.123Z"), version: "0123456" };
const report = (error: unknown) => describeError(error, where);

describe("the short reason is in plain words", () => {
  test("a function the server does not have means the two do not match", () => {
    const found = report(
      new Error(
        "[CONVEX Q(fights:endedWithoutYou)] [Request ID: ab12cd34] Server Error\nCould not find public function for 'fights:endedWithoutYou'. Did you forget to run `npx convex dev` or `npx convex deploy`?",
      ),
    );
    expect(found.reason).toBe("The website and its server do not match. The server probably needs an update.");
    expect(found).toMatchObject({ part: "server", serverFunction: "fights:endedWithoutYou", page: "world" });
    expect(found.details).toContain("the server function fights:endedWithoutYou");
    expect(found.details).toContain("Request: ab12cd34");
  });

  test("a server failure names the function and what the server said", () => {
    const found = report(
      new Error("[CONVEX M(matches:move)] [Request ID: 99aa] Server Error\nUncaught Error: A match must have its draft.\n    at handler (../convex/matches.ts:193:9)\n\n  Called by client"),
    );
    expect(found.reason).toBe("The server failed while running matches:move.");
    expect(found.details).toContain("- handler convex/matches.ts:193:9");
  });

  test("the live server gives no reason, and that still reads well", () => {
    const found = report(new Error("[CONVEX Q(players:me)] [Request ID: 99aa] Server Error\n  Called by client"));
    expect(found.reason).toBe("The server failed while running players:me.");
    expect(found.details).not.toContain("Message:");
  });

  test("a lost connection", () => {
    expect(report(new TypeError("Failed to fetch"))).toMatchObject({ part: "connection" });
    expect(isConnectionProblem(new TypeError("Load failed"))).toBe(true);
    expect(isConnectionProblem(new Error("Connection lost while action was in flight"))).toBe(true);
    expect(isConnectionProblem(new TypeError("x is not a function"))).toBe(false);
  });

  test("a crash of the page itself", () => {
    const missing = report(new TypeError("Cannot read properties of undefined (reading 'sideEntrances')"));
    expect(missing.reason).toContain("missing something it needed");
    expect(missing.details).toContain("sideEntrances");
    expect(report(new RangeError("Invalid array length")).reason).toBe("The page itself broke.");
    expect(report("just words").part).toBe("page");
    expect(report(undefined).reason).toBe("The page itself broke.");
    expect(report(new ConvexError("Sign in first.")).part).toBe("page");
  });
});

test("the details say the page, the time, what failed and which version", () => {
  const { details, at } = report(new RangeError("Invalid array length"));
  expect(at).toBe("2026-12-28 06:30:15 UTC");
  for (const line of ["Page: world", "Time: 2026-12-28 06:30:15 UTC", "What failed: the page", "Website version: 0123456"]) {
    expect(details).toContain(line);
  }
});

describe("nothing private is ever shown or copied", () => {
  const secrets = {
    "a player's id": "jd7f3k2m9x8q1w5e6r4t2y7u8i9o0p1a",
    "an id without digits": "kdjfhgkdjfhgkdjfhgkdjfhgkdjfhgkd",
    "a live key": "prod:happy-animal-123|eyJ2MiI6IjAwMDAifQ==",
    "a sign-in token": "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N",
    "an email": "someone.real@example.com",
    "a name": "Auntie Rosa",
    "a name in quotes": '"Auntie Rosa"',
    "a saved row": '{displayName: "Auntie Rosa", energy: 40}',
    "a password": "password: hunter2hunter2",
    "a username": "username=auntie_rosa",
    "an address with a token": "https://example.test/callback?code=abc123",
  };
  const pieces: Record<string, string[]> = {
    "a live key": ["happy-animal", "eyJ2"],
    "a sign-in token": ["eyJhbGci", "eyJzdWIi", "dozjgNry"],
    "an email": ["someone", "example.com"],
    "a name": ["Rosa"],
    "a name in quotes": ["Rosa"],
    "a saved row": ["Rosa", "displayName"],
    "a password": ["hunter2"],
    "a username": ["auntie_rosa"],
    "an address with a token": ["abc123", "example.test"],
  };

  test.each(Object.entries(secrets))("%s", (what, secret) => {
    const errors = [
      new Error(`Could not use ${secret} here`),
      new Error(`[CONVEX M(players:create)] [Request ID: 99aa] Server Error\nUncaught Error: Could not use ${secret} here\n    at handler (../convex/players.ts:1:1)`),
      new Error(`[CONVEX M(players:create)] [Request ID: 99aa] Server Error\nArgumentValidationError: Value does not match validator.\nPath: .x\nValue: ${secret}\n`),
    ];
    for (const error of errors) {
      const { reason, details } = report(error);
      for (const piece of pieces[what] ?? [secret]) {
        expect(reason).not.toContain(piece);
        expect(details).not.toContain(piece);
      }
    }
  });

  // What the language itself says is kept, so it is cleaned as well. It never holds a bare name.
  test.each(Object.entries(secrets).filter(([what]) => what !== "a name"))("%s, in an error of the language itself", (what, secret) => {
    for (const error of [
      new TypeError(`Could not use ${secret} here`),
      new Error(`[CONVEX M(players:create)] [Request ID: 99aa] Server Error\nUncaught TypeError: Could not use ${secret} here\n    at handler (../convex/players.ts:1:1)`),
    ]) {
      const { details } = report(error);
      expect(details).toContain("TypeError: Could not use");
      for (const piece of pieces[what] ?? [secret]) expect(details).not.toContain(piece);
    }
  });

  test("something thrown that is not an error is not repeated", () => {
    expect(report({ password: "hunter2hunter2" }).details).not.toContain("hunter2");
    expect(report("hunter2hunter2").details).not.toContain("hunter2");
  });

  test("the places in the code leave out the address and anything after a question mark", () => {
    const error = new RangeError("Invalid array length");
    error.stack = [
      "RangeError: Invalid array length",
      "    at drawMap (https://develop.example.test/assets/index-abc.js?token=abc123:10:20)",
      "    at https://develop.example.test/assets/index-abc.js:30:40",
      "openMap@https://develop.example.test/assets/index-abc.js:50:60",
      "    at Auntie Rosa said something",
    ].join("\n");
    const { details } = report(error);
    expect(details).toContain("- drawMap assets/index-abc.js:10:20");
    expect(details).toContain("- openMap assets/index-abc.js:50:60");
    for (const piece of ["example.test", "abc123", "Rosa"]) expect(details).not.toContain(piece);
  });

  test("a very long message is cut", () => {
    expect(cleanMessage("too long ".repeat(200)).length).toBeLessThan(310);
  });
});

test("what the server means for the player is shown as it is, and only an unexpected error is a crash", () => {
  expect(wordsForPlayer(new ConvexError("Finish your fight first."))).toBe("Finish your fight first.");
  expect(wordsForPlayer(new TypeError("Failed to fetch"))).toBe(NO_CONNECTION);
  expect(wordsForPlayer(new Error("[CONVEX M(auth:signIn)] [Request ID: 99aa] Server Error"))).toBeNull();
});
