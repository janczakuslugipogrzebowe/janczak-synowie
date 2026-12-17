import type { AuditStatus } from "./audit-types";
export type ProbeResult = { status: AuditStatus; detail: string };
export type ResourceKind = "link" | "image";
const redirectCodes = new Set([301, 302, 303, 307, 308]);
export function allowedResource(url: URL, origin: string, kind: ResourceKind): boolean {
  if (url.username || url.password || url.hash) return false;
  if (url.origin === origin) {
    return (
      /^\/(?:[a-zA-Z0-9_/-]+(?:\.[a-zA-Z0-9]+)?)?$/.test(url.pathname) &&
      !/^\/(?:admin|api|_next)(?:\/|$)/.test(url.pathname) &&
      !url.search
    );
  }
  return (
    kind === "image" &&
    url.protocol === "https:" &&
    !url.port &&
    url.hostname.endsWith(".public.blob.vercel-storage.com")
  );
}
export function looksLikeSoft404(html: string): boolean {
  // Next can send HTTP 200 after streaming starts, then emit a not-found boundary.
  return (
    /<title[^>]*>\s*(?:Strona niedostępna|404: This page could not be found|Nie znaleziono strony|Nie znaleziono nekrologu|Album niedostępny|Usługa niedostępna)(?:\s*\|[^<]*)?\s*<\/title>/i.test(
      html,
    ) || /NEXT_HTTP_ERROR_FALLBACK;404/.test(html)
  );
}
function imageBytesMatch(type: string, bytes: Uint8Array): boolean {
  if (!bytes.length) return false;
  if (type.includes("png")) return [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b);
  if (type.includes("jpeg")) return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const head = new TextDecoder().decode(bytes);
  if (type.includes("gif")) return /^GIF8[79]a/.test(head);
  if (type.includes("webp")) return head.startsWith("RIFF") && head.slice(8, 12) === "WEBP";
  if (type.includes("svg")) return /<svg(?:\s|>)/i.test(head);
  if (type.includes("avif")) return head.slice(4, 8) === "ftyp";
  return !/^\s*(?:<!doctype html|<html\b)/i.test(head);
}
async function readPrefix(response: Response, limit: number, requireEnd = false): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const buffer = new Uint8Array(limit);
  let size = 0;
  try {
    while (size < limit) {
      const { done, value } = await reader.read();
      if (done) return buffer.slice(0, size);
      const take = Math.min(value.length, limit - size);
      buffer.set(value.subarray(0, take), size);
      size += take;
      if (value.length > take && requireEnd) throw new Error("Odpowiedź przekracza limit odczytu.");
    }
    if (requireEnd) {
      const next = await reader.read();
      if (!next.done) throw new Error("Odpowiedź przekracza limit odczytu.");
    }
    return buffer.slice(0, size);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export async function probeResource(
  path: string,
  kind: ResourceKind,
  origin: string,
  request: typeof fetch = fetch,
): Promise<ProbeResult> {
  let url = new URL(path, origin);
  const seen = new Set<string>();
  const chain: string[] = [];
  const signal = AbortSignal.timeout(12000);
  for (let i = 0; i <= 5; i++) {
    if (!allowedResource(url, origin, kind))
      return {
        status: "skip",
        detail: `Adres lub cel przekierowania poza dozwolonym zakresem. ${chain.join(" → ")}`,
      };
    if (seen.has(url.href)) return { status: "error", detail: `Pętla przekierowań: ${chain.join(" → ")}` };
    seen.add(url.href);
    // GET checks what social crawlers actually receive; never treat HTML as an image.
    const response = await request(url, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal,
      headers: {
        Accept: kind === "image" ? "image/*,*/*;q=0.1" : "text/html,application/pdf,*/*",
        "User-Agent": "Janczak-SEO-Audit/2.2",
      },
    });
    const type = (response.headers.get("content-type") ?? "").toLowerCase();
    const location = response.headers.get("location");
    if (redirectCodes.has(response.status)) {
      await response.body?.cancel().catch(() => {});
      if (!location) return { status: "error", detail: `HTTP ${response.status} bez Location` };
      chain.push(`${response.status} ${url.pathname}`);
      url = new URL(location, url);
      continue;
    }
    const prefix = chain.length ? `${chain.join(" → ")} → ` : "";
    const detail = `${prefix}GET HTTP ${response.status} · ${type || "brak Content-Type"}`;
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { status: "error", detail };
    }
    if (kind === "image") {
      if (!type.startsWith("image/")) {
        await response.body?.cancel().catch(() => {});
        return { status: "error", detail: detail + " — odpowiedź nie jest obrazem." };
      }
      const generated = /\/(?:social-image|opengraph-image)$/.test(url.pathname);
      const bytes = await readPrefix(response, generated ? 4_000_000 : 8192, generated);
      const isPng = type.includes("png");
      if (
        !imageBytesMatch(type, bytes) ||
        (generated && isPng && new TextDecoder().decode(bytes.slice(-8, -4)) !== "IEND")
      )
        return { status: "error", detail: detail + " — nieprawidłowa lub niepełna zawartość obrazu." };
      const size = response.headers.get("content-length");
      return { status: chain.length ? "warning" : "ok", detail: detail + (size ? ` · ${size} B` : "") };
    }
    if (type.includes("text/html")) {
      const body = new TextDecoder().decode(await readPrefix(response, 3_000_000));
      if (looksLikeSoft404(body))
        return { status: "error", detail: detail + " — wykryto stronę błędu (soft 404)." };
    } else await response.body?.cancel().catch(() => {});
    return { status: chain.length ? "warning" : "ok", detail };
  }
  return { status: "error", detail: `Przekroczono limit 5 przekierowań: ${chain.join(" → ")}` };
}
