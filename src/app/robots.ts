import type { MetadataRoute } from "next";
import { getSeo } from "@/lib/seo/data";
import { siteUrl, productionIndexing } from "@/lib/seo/site-url";
export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = await getSeo();
  // Public noindex is deliberately crawlable; admin and API are protected independently.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] },
    ...(productionIndexing() && seo.enabled ? { sitemap: `${siteUrl()}/sitemap.xml`, host: siteUrl() } : {}),
  };
}
