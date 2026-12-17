import type { Metadata } from "next";
import { getSeo } from "./data";
import { getPageOverride } from "./records";
import { siteUrl, productionIndexing } from "./site-url";
import type { PageSeo } from "./schema";
import { BASE_FALLBACKS, pageKey, type PageFallback } from "./registry-types";
import { resolveMetadata } from "./resolve";
export async function pageMetadata(
  path: string,
  fallback: PageFallback,
  legacy?: PageSeo,
  key = pageKey("page", path),
): Promise<Metadata> {
  const [global, custom] = await Promise.all([getSeo(), getPageOverride(key)]);
  const base = BASE_FALLBACKS[path] ? { ...BASE_FALLBACKS[path], ...fallback } : fallback;
  // A search/filter URL remains noindex regardless of the canonical page's settings.
  if (BASE_FALLBACKS[path] && fallback.index === false) base.eligible = false;
  const m = resolveMetadata(
    global,
    path,
    base,
    custom ?? legacy ?? global.pages[path],
    siteUrl(),
    productionIndexing(),
  );
  return {
    metadataBase: new URL(siteUrl()),
    title: { absolute: m.title },
    description: m.description,
    alternates: { canonical: m.canonical },
    robots: { index: m.index, follow: m.follow },
    ...(global.favicon ? { icons: { icon: global.favicon } } : {}),
    verification: global.verification ? { google: global.verification } : undefined,
    openGraph: {
      title: m.ogTitle,
      description: m.ogDescription,
      url: m.canonical,
      siteName: global.siteName,
      locale: "pl_PL",
      type: "website",
      ...(m.image ? { images: [{ url: m.image, alt: m.imageAlt }] } : {}),
    },
    twitter: {
      card: m.twitterImage ? "summary_large_image" : "summary",
      title: m.twitterTitle,
      description: m.twitterDescription,
      ...(m.twitterImage ? { images: [m.twitterImage] } : {}),
    },
  };
}
