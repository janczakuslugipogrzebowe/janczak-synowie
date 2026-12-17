import { redirectMissing } from "@/lib/seo/manual-redirect";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublishedOfferServices } from "@/lib/offer/services-data";
import { publicServices, servicePath, resolveService } from "@/lib/offer/service-catalog";
import { getPublishedGalleryData } from "@/lib/gallery/data";
import { getPublishedDocumentsLibrary } from "@/lib/documents/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";
import { pageKey } from "@/lib/seo/registry-types";
import { pageMetadata } from "@/lib/seo/metadata";
import { siteUrl } from "@/lib/seo/site-url";
import { getPublishedSubpageBlock } from "@/lib/subpages/data";
import ServicePageContent from "@/components/offer/service-page";
import JsonLd from "@/components/seo/json-ld";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const item = resolveService(await getPublishedOfferServices(), slug);
  if (!item) return { title: "Usługa niedostępna", robots: { index: false, follow: false } };
  return pageMetadata(
    servicePath(item),
    {
      title: item.title,
      description: item.lead,
      image: item.imageUrl,
      imageAlt: item.imageAlt,
      index: item.seo?.index === true,
      eligible: item.seo?.index === true,
    },
    item.seo,
    pageKey("service", item.id),
  );
}
async function Content({ params }: Props) {
  const { slug } = await params;
  const [catalog, settings] = await Promise.all([getPublishedOfferServices(), getPublishedSiteSettings()]);
  const entries = publicServices(catalog),
    item = resolveService(catalog, slug);
  if (!item) {
    await redirectMissing(`/oferta/${slug}`);
    notFound();
  }
  if (servicePath(item) !== `/oferta/${slug}`) permanentRedirect(servicePath(item));
  const [gallery, documents, bottom] = await Promise.all([
    getPublishedGalleryData(),
    getPublishedDocumentsLibrary(),
    getPublishedSubpageBlock("oferta", "bottom"),
  ]);
  const base = siteUrl();
  const url = base + servicePath(item);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Service",
              "@id": url + "#service",
              name: item.title,
              description: item.lead,
              url,
              provider: { "@id": base + "/#business" },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Strona główna", item: base },
                { "@type": "ListItem", position: 2, name: "Oferta", item: base + "/oferta" },
                { "@type": "ListItem", position: 3, name: item.title, item: url },
              ],
            },
          ],
        }}
      />
      <ServicePageContent
        item={item}
        bottom={bottom}
        settings={settings}
        phone={settings.primaryPhone}
        albums={gallery.albums.filter((a) => a.published && item.albumIds?.includes(a.id))}
        documents={documents.filter((d) => d.published && item.documentIds?.includes(d.id))}
        related={entries
          .filter((s) => s.id !== item.id && (!item.relatedIds || item.relatedIds.includes(s.id)))
          .sort((a, b) => Number(b.categoryId === item.categoryId) - Number(a.categoryId === item.categoryId))
          .slice(0, 3)}
      />
    </>
  );
}
export default function Page(props: Props) {
  return (
    <main id="main">
      <Suspense fallback={<div className="min-h-[100svh] bg-[#f8f4ec]" />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
