import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry } from "@/lib/seo/registry";
import { auditOrigin } from "@/lib/seo/audit-server";
import { siteUrl } from "@/lib/seo/site-url";
import {
  cruxChecks,
  executeLocal,
  getSchemaVocabulary,
  localAuditAllowed,
  localCheck,
} from "@/lib/seo/local-audit-server";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
let active = false;
export async function POST(request: Request) {
  if (!localAuditAllowed(request))
    return reply(
      {
        error:
          "Audyt rozszerzony działa wyłącznie na localhost z SEO_LOCAL_AUDIT=1; jest zablokowany na Vercelu.",
      },
      403,
    );
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  if (!(await getAdminUid())) return reply({ error: "Brak dostępu." }, 401);
  if (active) return reply({ error: "Inna lokalna kontrola jest w trakcie. Spróbuj ponownie." }, 409);
  active = true;
  try {
    const raw = await request.text();
    if (raw.length > 10000) return reply({ error: "Za duże dane." }, 413);
    const data = JSON.parse(raw);
    if (data.mode === "status") {
      const status = await executeLocal("status", {});
      return status.failed
        ? reply(
            { error: `Zainstaluj lokalne narzędzia audytu: ${status.checks[0]?.detail ?? "Brak narzędzi"}` },
            503,
          )
        : reply({ enabled: true });
    }
    if (data.mode === "external") {
      if (typeof data.url !== "string" || data.url.length > 2000)
        return reply({ error: "Nieprawidłowy adres." }, 400);
      return reply(await executeLocal("external", { url: data.url }));
    }
    if (data.mode !== "browser" && data.mode !== "lighthouse")
      return reply({ error: "Nieznany rodzaj kontroli." }, 400);
    const page = (await getPageRegistry()).find((p) => p.id === data.id);
    if (!page) return reply({ error: "Adres nie istnieje w rejestrze publicznym." }, 404);
    const origin = auditOrigin();
    if (data.mode === "browser") {
      if (!["mobile", "tablet", "laptop", "desktop"].includes(data.viewport))
        return reply({ error: "Nieznany viewport." }, 400);
      const exp = data.expected ?? {};
      const expected = {
        title: String(exp.title ?? "").slice(0, 400),
        description: String(exp.description ?? "").slice(0, 1000),
        canonical: String(exp.canonical ?? "").slice(0, 800),
        index: typeof exp.index === "boolean" ? exp.index : null,
      };
      const result = await executeLocal("browser", {
        origin,
        path: page.path,
        viewport: data.viewport,
        expected,
      });
      if (data.viewport === "laptop" && result.schemas) {
        const vocabulary = await getSchemaVocabulary();
        const schema = await executeLocal("schema", {
          path: page.path,
          canonical: siteUrl() + page.path,
          scripts: result.schemas,
          vocabulary,
        });
        result.checks.push(...schema.checks);
      } else if (data.viewport === "laptop")
        result.checks.push(
          localCheck(
            page.path,
            "schema-browser",
            "Schema.org – słownik",
            "skip",
            "Walidacja słownika",
            "Nie uzyskano DOM z przeglądarki.",
          ),
        );
      return reply({ checks: result.checks, failed: result.failed });
    }
    if (data.strategy !== "mobile" && data.strategy !== "desktop")
      return reply({ error: "Nieznana strategia." }, 400);
    const [lab, field] = await Promise.all([
      executeLocal("lighthouse", { origin, path: page.path, strategy: data.strategy }),
      cruxChecks(page.path, siteUrl() + page.path, data.strategy),
    ]);
    return reply({ checks: [...lab.checks, ...field], failed: lab.failed });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "Audyt lokalny nie powiódł się." }, 500);
  } finally {
    active = false;
  }
}
