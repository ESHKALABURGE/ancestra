/** What a page shows until the server has answered. It waits a moment before it shows, so a quick answer does not flash. */
export function Loading() {
  return (
    <p className="anc-pn anc-loading" role="status">
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Loading…
    </p>
  );
}
