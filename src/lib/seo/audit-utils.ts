/** Compare URL identity without hiding real differences in host, path, query or fragment. */
export function normalizedUrl(value: string): string {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
export function sameUrl(a: string, b: string): boolean {
  const left = normalizedUrl(a);
  return !!left && left === normalizedUrl(b);
}
/** Check original image URLs rather than every responsive Next Image variant.
 * Local canonical assets are checked against the environment being audited.
 * The server independently validates all URLs before requesting them.
 */
export function auditImageSource(src: string, origin: string, domain: string, pagePath = "/"): string {
  try {
    const u = new URL(src, new URL(pagePath, origin));
    const local = [origin, domain].includes(u.origin);
    if (local && u.pathname === "/_next/image") {
      const original = u.searchParams.get("url");
      if (!original) return u.href;
      const target = new URL(original, origin);
      if (target.pathname === "/_next/image" && [origin, domain].includes(target.origin)) return u.href;
      return [origin, domain].includes(target.origin) ? target.pathname + target.search : target.href;
    }
    return local ? u.pathname + u.search : u.href;
  } catch {
    return src;
  }
}
