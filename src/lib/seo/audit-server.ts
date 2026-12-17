import "server-only";
import { siteUrl, productionIndexing } from "./site-url";
import { getSeo } from "./data";
import { getPageOverride } from "./records";
import { resolveMetadata } from "./resolve";
import { probeResource } from "./resource-audit";
import { inspectHtml } from "./html-audit";
import type { AuditCheck, AuditedPage, AuditBatch } from "./audit-types";
import type { SeoPage } from "./registry-types";
// Never accept a URL or Host from the browser. Only trusted deployment configuration.
export function auditOrigin() {
  if (process.env.VERCEL_ENV === "production") return siteUrl();
  if (process.env.VERCEL_ENV === "preview" && /^[a-z0-9-]+\.vercel\.app$/.test(process.env.VERCEL_URL ?? ""))
    return `https://${process.env.VERCEL_URL}`;
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Nieprawidłowy PORT.");
  return `http://localhost:${port}`;
}
async function bounded(url: string) {
  const r = await fetch(url, {
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(9000),
    headers: {
      "User-Agent": "Janczak-SEO-Audit/2.1 (HTML audit)",
      Accept: "text/html,application/xml,text/plain,*/*",
    },
  });
  const reader = r.body?.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  if (reader)
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 3_000_000) throw new Error("Odpowiedź przekracza limit 3 MB.");
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  return { r, text: Buffer.concat(chunks).toString("utf8") };
}
export async function runAudit(pages: SeoPage[], globalChecks: boolean): Promise<AuditBatch> {
  const origin = auditOrigin(),
    domain = siteUrl(),
    global = await getSeo(),
    production = productionIndexing();
  const checks: AuditCheck[] = [];
  let sitemap: string[] | null = null;
  const add = (
    id: string,
    group: string,
    status: AuditCheck["status"],
    label: string,
    detail: string,
    path = "/",
  ) => checks.push({ id, group, status, label, detail, path });
  const reports = await Promise.all(
    pages.map(async (p) => {
      try {
        const expected = resolveMetadata(
          global,
          p.path,
          p.fallback,
          (await getPageOverride(p.id)) ?? p.legacy ?? global.pages[p.path],
          domain,
          production,
        );
        const { r, text } = await bounded(origin + p.path);
        return inspectHtml(
          p.path,
          text,
          r.status,
          { robots: r.headers.get("x-robots-tag") ?? "", type: r.headers.get("content-type") ?? "" },
          expected,
          origin,
          domain,
        );
      } catch (e) {
        return {
          path: p.path,
          status: null,
          title: "",
          description: "",
          canonical: "",
          index: null,
          links: [],
          images: [],
          checks: [
            {
              id: `${p.path}:fetch`,
              group: "Dostępność",
              status: "skip",
              label: "Nie udało się zbadać strony",
              detail: e instanceof Error ? e.message : "Błąd sieci",
              path: p.path,
            },
          ],
        } satisfies AuditedPage;
      }
    }),
  );
  if (globalChecks) {
    add(
      "domain",
      "Domena",
      domain === "https://www.janczak-synowie.pl" ? "ok" : "error",
      "Domena kanoniczna",
      domain,
    );
    add(
      "environment",
      "Indeksowanie",
      "ok",
      "Tryb środowiska",
      production
        ? global.enabled
          ? "Produkcja – indeksowanie włączone"
          : "Produkcja – świadomie wyłączone indeksowanie"
        : "Środowisko testowe – noindex",
    );
    await Promise.all(
      ["/robots.txt", "/sitemap.xml"].map(async (path) => {
        try {
          const { r, text } = await bounded(origin + path);
          if (r.status !== 200) {
            add(path, "Indeksowanie", "error", path, `HTTP ${r.status}`, path);
            return;
          }
          if (path === "/sitemap.xml") {
            const valid = /<urlset\b/i.test(text);
            sitemap = valid
              ? [...text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"))
              : null;
            add(
              path,
              "Indeksowanie",
              valid ? "ok" : "error",
              "Mapa witryny",
              valid ? `${sitemap?.length ?? 0} adresów` : "Brak prawidłowego urlset",
              path,
            );
          } else {
            const blocked = /^\s*Disallow:\s*\/\s*$/im.test(text);
            add(
              path,
              "Indeksowanie",
              blocked && production && global.enabled ? "error" : "ok",
              "Robots.txt",
              blocked ? "Wykryto blokadę całej witryny." : "Brak globalnej blokady skanowania.",
              path,
            );
          }
        } catch (e) {
          add(
            path,
            "Indeksowanie",
            "skip",
            path,
            e instanceof Error ? e.message : "Nie udało się pobrać",
            path,
          );
        }
      }),
    );
  }
  return { origin, pages: reports, checks, sitemap };
}

export async function auditResources(
  items: { path: string; kind: "link" | "image" }[],
): Promise<AuditCheck[]> {
  const origin = auditOrigin();
  return Promise.all(
    items.map(async ({ path, kind }, i) => {
      const base = {
        id: `resource:${kind}:${path}`,
        group: kind === "image" ? "Zdjęcia" : "Linkowanie",
        label: kind === "image" ? "Dostępność obrazu" : "Dostępność odnośnika",
        path,
      };
      try {
        return { ...base, ...(await probeResource(path, kind, origin)) } satisfies AuditCheck;
      } catch (e) {
        return {
          ...base,
          id: base.id + ":" + i,
          status: "skip",
          detail: e instanceof Error ? e.message : "Błąd sieci",
        } satisfies AuditCheck;
      }
    }),
  );
}
