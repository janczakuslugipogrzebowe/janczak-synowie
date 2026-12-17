import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry } from "@/lib/seo/registry";
import { runAudit, auditResources } from "@/lib/seo/audit-server";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  if (!(await getAdminUid())) return reply({ error: "Brak dostępu." }, 401);
  try {
    const raw = await request.text();
    if (raw.length > 8000) return reply({ error: "Za duże dane." }, 413);
    const { ids, global, resources } = JSON.parse(raw);
    if (resources !== undefined) {
      if (
        !Array.isArray(resources) ||
        resources.length > 4 ||
        resources.some(
          (r) =>
            !r || typeof r.path !== "string" || r.path.length > 800 || !["link", "image"].includes(r.kind),
        )
      )
        return reply({ error: "Nieprawidłowa lista zasobów." }, 400);
      return reply({ checks: await auditResources(resources) });
    }
    if (!Array.isArray(ids) || ids.length > 4 || ids.some((x) => typeof x !== "string"))
      return reply({ error: "Maksymalnie 4 strony na partię." }, 400);
    const registry = await getPageRegistry(),
      pages = registry.filter((p) => ids.includes(p.id));
    return reply(await runAudit(pages, global === true));
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "Audyt nie powiódł się." }, 500);
  }
}
