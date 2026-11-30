/** A loaded page is stale once production serves a different deployment. Local builds never reload. */
export function shopVersionIsStale(loadedId: string, latestId: string): boolean {
  const loaded = loadedId.trim();
  const latest = latestId.trim();
  if (!loaded || !latest || loaded === "local" || latest === "local") return false;
  return loaded !== latest;
}

/** Reload the till only when it has nothing to lose. A cart with lines stays put. */
export function shopShouldReloadTill(stale: boolean, onTill: boolean, lineCount: number): boolean {
  return stale && onTill && lineCount === 0;
}
