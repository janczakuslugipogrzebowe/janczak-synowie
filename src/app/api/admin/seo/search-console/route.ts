import { createSign } from "node:crypto";
import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry } from "@/lib/seo/registry";
import { EXPECTED_SITE_URL } from "@/lib/seo/site-url";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
async function token() {
  const email = process.env.GSC_CLIENT_EMAIL,
    encoded = process.env.GSC_PRIVATE_KEY_BASE64;
  if (!email || !encoded)
    throw new Error(
      "Brak GSC_CLIENT_EMAIL lub GSC_PRIVATE_KEY_BASE64. Dodaj konto usługi do Search Console.",
    );
  const now = Math.floor(Date.now() / 1000),
    enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const msg =
    enc({ alg: "RS256", typ: "JWT" }) +
    "." +
    enc({
      iss: email,
      scope: "https://www.googleapis.com/auth/webmasters.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    });
  const assertion =
    msg +
    "." +
    createSign("RSA-SHA256").update(msg).sign(Buffer.from(encoded, "base64").toString("utf8"), "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!r.ok) throw new Error(`Autoryzacja Google: HTTP ${r.status}.`);
  const d = await r.json();
  if (typeof d.access_token !== "string") throw new Error("Brak tokenu Google.");
  return d.access_token as string;
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  if (!(await getAdminUid())) return reply({ error: "Brak dostępu." }, 401);
  try {
    const { id } = await request.json();
    const property = process.env.GSC_PROPERTY || "sc-domain:janczak-synowie.pl";
    if (!["sc-domain:janczak-synowie.pl", EXPECTED_SITE_URL + "/"].includes(property))
      return reply({ error: "Nieprawidłowe GSC_PROPERTY." }, 400);
    const access = await token();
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
      if (!r.ok) throw new Error(`Search Console: HTTP ${r.status}. Sprawdź dostęp do domeny.`);
      return (await r.json()).rows ?? [];
    };
    const [total, queries, pages] = await Promise.all([query([]), query(["query"]), query(["page"])]);
    return reply({ start, end, total: total[0] ?? null, queries, pages });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "Nie udało się połączyć z Google." }, 502);
  }
}
