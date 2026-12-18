import { gsc, GscError } from "@/lib/seo/gsc-oauth";
import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry } from "@/lib/seo/registry";
import { EXPECTED_SITE_URL } from "@/lib/seo/site-url";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  const uid = await getAdminUid();
  if (!uid) return reply({ error: "Brak dostępu." }, 401);
  try {
    const { id } = await request.json();
    const client = gsc(request, uid);
    const property = client.property;
    const access = await client.access();
    const headers = { Authorization: `Bearer ${access}`, "Content-Type": "application/json" };
    if (id) {
      const p = (await getPageRegistry()).find((x) => x.id === id);
      if (!p) return reply({ error: "Nie ma takiej strony." }, 400);
      const r = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
        method: "POST",
        headers,
        body: JSON.stringify({
          inspectionUrl: EXPECTED_SITE_URL + p.path,
          siteUrl: property,
          languageCode: "pl-PL",
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) return reply({ error: `URL Inspection: HTTP ${r.status}. Sprawdź dostęp do domeny.` }, 502);
      const d = await r.json();
      return reply({ inspection: d.inspectionResult?.indexStatusResult ?? null });
    }
    const end = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10),
      start = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
    const query = async (dimensions: string[]) => {
      const r = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          startDate: start,
          endDate: end,
          dimensions,
          rowLimit: dimensions.length ? 25 : 1,
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new GscError(`Search Console: HTTP ${r.status}. Sprawdź dostęp do domeny.`);
      return (await r.json()).rows ?? [];
    };
    const [total, queries, pages] = await Promise.all([query([]), query(["query"]), query(["page"])]);
    return reply({ start, end, total: total[0] ?? null, queries, pages });
  } catch (e) {
    return reply({ error: e instanceof GscError ? e.message : "Nie udało się połączyć z Google." }, 502);
  }
}
