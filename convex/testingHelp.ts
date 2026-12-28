// Buttons that are only there to try things out sooner. Each has one line here, and nothing else switches it: the server
// asks it before it does anything, and tells the screens whether to show the button (convex/README.md).

/**
 * "Rush hatch": an egg can be made ready at once, instead of after one to three days.
 * FOR TESTING. It is off, unless a server's private setting RUSH_HATCH says "on". It is not a line of code on purpose, so
 * the same code gives nobody a free egg on a server where nobody chose that.
 */
export const rushHatchOn = (): boolean => process.env.RUSH_HATCH === "on";

/**
 * Whether this server is the test server: only there do the test tools work (convex/testTools.ts). Its private setting
 * TEST_SERVER says so (convex/README.md). It is not a line of code on purpose, so the same code does nothing on the live
 * server, which must never have that setting.
 */
export const onTestServer = (): boolean => process.env.TEST_SERVER === "yes";
