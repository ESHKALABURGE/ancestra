import type { ErrorPageAudience } from "../ui-kit";

// Written into the website when it is built, by vite.config.ts. Not there means the live site.
declare const __SHOW_ERROR_DETAILS__: boolean | undefined;
declare const __SITE_VERSION__: string | undefined;

/** The one setting that decides testing or live. Anything but a plain yes is live, which shows no details. */
export const audienceFor = (showDetails: unknown): ErrorPageAudience => (showDetails === true ? "testing" : "player");

export const ERROR_AUDIENCE = audienceFor(typeof __SHOW_ERROR_DETAILS__ === "undefined" ? undefined : __SHOW_ERROR_DETAILS__);
export const SITE_VERSION = typeof __SITE_VERSION__ === "undefined" ? undefined : __SITE_VERSION__;
