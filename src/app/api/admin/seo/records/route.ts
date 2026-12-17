import { getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { getPageRegistry, getImageRegistry } from "@/lib/seo/registry";
import { saveRecord } from "@/lib/seo/records";
import { parsePageSeo, type PageSeo } from "@/lib/seo/schema";
import type { ImageSeo } from "@/lib/seo/registry-types";
import { revalidatePath, revalidateTag } from "next/cache";
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  const uid = await getAdminUid();
  if (!uid) return reply({ error: "Brak dostępu." }, 401);
  try {
    const raw = await request.text();
    if (raw.length > 24000) return reply({ error: "Za duże dane." }, 413);
    const { type, key, value, revision, publish } = JSON.parse(raw);
    if (
      !["pages", "images"].includes(type) ||
      typeof key !== "string" ||
      typeof revision !== "string" ||
      typeof publish !== "boolean"
    )
      throw new Error("Nieprawidłowy rekord.");
    let content: PageSeo | ImageSeo | null;
    if (type === "pages") {
      const pages = await getPageRegistry();
      const entry = pages.find((p) => p.id === key);
      if (!entry) throw new Error("Strona nie jest już opublikowana.");
      const parsed = value === null ? null : parsePageSeo(value);
      if (
        parsed?.canonicalPath &&
        parsed.canonicalPath !== entry.path &&
        !pages.some((p) => p.path === parsed.canonicalPath)
      )
        throw new Error("Canonical musi wskazywać istniejącą stronę publiczną.");
      if (parsed?.index && entry.kind === "album" && entry.fallback.eligible === false)
        throw new Error("Album jest pusty.");
      content = parsed;
    } else {
      if (!(await getImageRegistry()).some((i) => i.key === key))
        throw new Error("Zdjęcie nie występuje już w opublikowanej treści.");
      if (
        value !== null &&
        (typeof value?.alt !== "string" ||
          value.alt.length > 300 ||
          /[\u0000-\u001f\u007f]/.test(value.alt) ||
          typeof value.decorative !== "boolean")
      )
        throw new Error("Nieprawidłowy ALT.");
      content =
        value === null
          ? null
          : ({ alt: value.decorative ? "" : value.alt.trim(), decorative: value.decorative } as ImageSeo);
    }
    const record = await saveRecord(type, key, content, revision, publish, uid);
    if (publish) {
      revalidateTag("janczak-seo", { expire: 0 });
      if (type === "pages" && key.startsWith("obituary:")) revalidateTag("janczak-obituaries", { expire: 0 });
      if (type === "pages" && key.startsWith("service:"))
        revalidateTag("janczak-offer-services", { expire: 0 });
      revalidatePath("/", "layout");
      revalidatePath("/sitemap.xml");
    }
    return reply({ record });
  } catch (e) {
    return reply(
      {
        error:
          e instanceof Error && e.message === "CONFLICT"
            ? "Konflikt wersji – odśwież panel przed zapisem."
            : e instanceof Error
              ? e.message
              : "Błąd zapisu.",
      },
      e instanceof Error && e.message === "CONFLICT" ? 409 : 400,
    );
  }
}
