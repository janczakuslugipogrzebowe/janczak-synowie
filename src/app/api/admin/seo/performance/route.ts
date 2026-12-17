import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry } from "@/lib/seo/registry";
import { siteUrl, EXPECTED_SITE_URL } from "@/lib/seo/site-url";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  if (!(await getAdminUid())) return reply({ error: "Brak dostępu." }, 401);
  try {
    const { id, strategy } = await request.json();
    const page = (await getPageRegistry()).find((p) => p.id === id);
    if (!page || !["mobile", "desktop"].includes(strategy))
      return reply({ error: "Wybierz prawidłowy adres i urządzenie." }, 400);
    if (siteUrl() !== EXPECTED_SITE_URL)
      return reply({ error: "Ustaw prawidłową domenę w NEXT_PUBLIC_SITE_URL." }, 400);
    const url = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    url.searchParams.set("url", siteUrl() + page.path);
    url.searchParams.set("strategy", strategy);
    url.searchParams.append("category", "performance");
    url.searchParams.append("category", "seo");
    const key = process.env.GOOGLE_PAGESPEED_API_KEY;
    if (key) url.searchParams.set("key", key);
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(50000), redirect: "error" });
    if (!r.ok)
      return reply(
        { error: `PageSpeed Insights: HTTP ${r.status}. Sprawdź limit API i GOOGLE_PAGESPEED_API_KEY.` },
        502,
      );
    const data = await r.json();
    const lh = data.lighthouseResult;
    if (!lh) return reply({ error: "Google nie zwrócił pomiaru laboratoryjnego." }, 502);
    const pick = (k: string) => lh.audits?.[k]?.displayValue ?? null;
    return reply({
      url: siteUrl() + page.path,
      strategy,
      at: new Date().toISOString(),
      performance: lh.categories?.performance?.score ?? null,
      seo: lh.categories?.seo?.score ?? null,
      lcp: pick("largest-contentful-paint"),
      cls: pick("cumulative-layout-shift"),
      tbt: pick("total-blocking-time"),
      field: data.loadingExperience?.metrics ?? null,
    });
  } catch {
    return reply({ error: "Nie udało się wykonać pomiaru. Sprawdź dostęp API i spróbuj ponownie." }, 502);
  }
}
