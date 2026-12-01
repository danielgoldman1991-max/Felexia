/** Map a shared boutique href onto the standalone shop shell. */
export function shopSurfaceHref(standalone: boolean, href: string): string {
  if (!standalone) return href;
  const hashIndex = href.indexOf("#");
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const queryIndex = withoutHash.indexOf("?");
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : "";
  const path = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  if (path !== "/boutique" && !path.startsWith("/boutique/")) return href;
  const next = path === "/boutique" ? "/shop/app" : `/shop/app${path.slice("/boutique".length)}`;
  return `${next}${query}${hash}`;
}
