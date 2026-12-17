import type { MetadataRoute } from "next";
import { getPageRegistry } from "@/lib/seo/registry";
import { getSeo } from "@/lib/seo/data";
import { getPageOverride } from "@/lib/seo/records";
import { resolveMetadata } from "@/lib/seo/resolve";
import { siteUrl, productionIndexing } from "@/lib/seo/site-url";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = await getSeo();
  if (!productionIndexing() || !seo.enabled) return [];
  const pages = await getPageRegistry(),
    domain = siteUrl();
  const items = await Promise.all(
    pages.map(async (p) => {
      const m = resolveMetadata(
        seo,
        p.path,
        p.fallback,
        (await getPageOverride(p.id)) ?? p.legacy ?? seo.pages[p.path],
        domain,
        true,
      );
      return m.index && m.canonical === domain + p.path
        ? {
            url: domain + p.path,
            ...(p.updatedAt && Number.isFinite(Date.parse(p.updatedAt))
              ? { lastModified: new Date(p.updatedAt) }
              : {}),
          }
        : null;
    }),
  );
  return items.filter((x): x is NonNullable<typeof x> => x !== null);
}
