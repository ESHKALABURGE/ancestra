// The one setting that decides what the error page shows (#509): the details, for testing, or none, for players.
// vite.config.ts writes it into the website when it is built. Cloudflare fills in CF_PAGES_BRANCH by itself.

type Env = Record<string, string | undefined>;

/** True on a laptop and on every preview. False on the live site, and whenever it is not sure. */
export function showErrorDetails(env: Env, isLaptop = false): boolean {
  if (env.CF_PAGES_BRANCH === "main") return false;
  return isLaptop || Boolean(env.CF_PAGES_BRANCH);
}

/** What vite.config.ts writes into the website. The version is the first letters of the commit, which are public. */
export function errorSettings(env: Env, isLaptop = false) {
  const commit = env.CF_PAGES_COMMIT_SHA ?? "";
  return {
    __SHOW_ERROR_DETAILS__: JSON.stringify(showErrorDetails(env, isLaptop)),
    __SITE_VERSION__: JSON.stringify(/^[0-9a-f]{7,}$/.test(commit) ? commit.slice(0, 7) : ""),
  };
}
