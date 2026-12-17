import { getPageRegistry } from "@/lib/seo/registry";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminUid, isAdminConfigured } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getAdminSeo, saveSeo } from "@/lib/seo/data";
import { parseSeo } from "@/lib/seo/schema";
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET() {
  if (!isAdminConfigured() || !(await getAdminUid())) return reply({ error: "Brak dostępu." }, 401);
  try {
    return reply(await getAdminSeo());
  } catch {
    return reply({ error: "Błąd odczytu SEO." }, 500);
  }
}
async function save(request: Request, publish: boolean) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  if (!isAdminConfigured()) return reply({ error: "Brak konfiguracji." }, 503);
  const uid = await getAdminUid();
  if (!uid) return reply({ error: "Brak dostępu." }, 401);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "Wymagany JSON." }, 415);
  const revision = request.headers.get("if-match");
  if (!revision) return reply({ error: "Odśwież formularz." }, 428);
  let content;
  try {
    const raw = await request.text();
    if (raw.length > 300000) return reply({ error: "Za duże dane." }, 413);
    content = parseSeo(JSON.parse(raw));
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "Błędne dane." }, 400);
  }
  try {
    const pages = await getPageRegistry();
    const active = new Set(pages.map((p) => p.path));
    const aliases = new Set(pages.flatMap((p) => p.aliases ?? []));
    for (const r of content.redirects ?? [])
      if (active.has(r.from) || aliases.has(r.from) || !active.has(r.to))
        return reply(
          { error: "Źródło przekierowania koliduje z aktywnym adresem lub cel nie istnieje." },
          400,
        );
    const next = await saveSeo(content, uid, publish, revision);
    if (publish) {
      revalidateTag("janczak-seo", { expire: 0 });
      revalidatePath("/", "layout");
      revalidatePath("/sitemap.xml");
      revalidatePath("/robots.txt");
    }
    return reply({ ok: true, revision: next });
  } catch (e) {
    return e instanceof Error && e.message === "CONFLICT"
      ? reply({ error: "Konflikt wersji. Odśwież formularz." }, 409)
      : reply({ error: "Nie udało się zapisać." }, 500);
  }
}
export const PUT = (r: Request) => save(r, false);
export const POST = (r: Request) => save(r, true);
