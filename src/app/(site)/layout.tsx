import { getImageRegistry } from "@/lib/seo/registry";
import { getPublishedImageOverrides } from "@/lib/seo/records";
import { SeoImageProvider } from "@/components/seo/managed-image";
import { getPublishedOfferServices } from "@/lib/offer/services-data";
import { publicServices, servicePath } from "@/lib/offer/service-catalog";
import { getSeo } from "@/lib/seo/data";
import { siteUrl } from "@/lib/seo/site-url";
import JsonLd from "@/components/seo/json-ld";
import { Suspense } from "react";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/footer/site-footer";
import { getPublishedFooter } from "@/lib/footer/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";
import { getFooterCopyrightYear } from "@/lib/footer/year";

async function GlobalFooter() {
  const [data, settings, copyrightYear, catalog] = await Promise.all([
    getPublishedFooter(),
    getPublishedSiteSettings(),
    getFooterCopyrightYear(),
    getPublishedOfferServices(),
  ]);
  return (
    <SiteFooter
      data={data}
      settings={settings}
      copyrightYear={copyrightYear}
      offerLinks={publicServices(catalog)
        .filter((s) => s.showInMenu !== false)
        .map((s) => ({ href: servicePath(s), label: s.title }))}
    />
  );
}

async function GlobalHeader() {
  const [catalog, settings] = await Promise.all([getPublishedOfferServices(), getPublishedSiteSettings()]);
  return (
    <SiteHeader
      logo={settings.logo}
      offers={publicServices(catalog)
        .filter((s) => s.showInMenu !== false)
        .map((s) => ({
          href: servicePath(s),
          label: s.title,
          category: catalog.categories.find((c) => c.id === s.categoryId)?.title || "Zakres usług",
        }))}
    />
  );
}
async function BusinessData() {
  const [seo, settings, footer] = await Promise.all([
    getSeo(),
    getPublishedSiteSettings(),
    getPublishedFooter(),
  ]);
  const base = siteUrl();
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebSite", "@id": base + "/#website", name: seo.siteName, url: base },
          {
            "@type": "LocalBusiness",
            "@id": base + "/#business",
            name: settings.companyName,
            url: base,
            description: settings.companyDescription,
            telephone: settings.primaryPhone,
            address: {
              "@type": "PostalAddress",
              streetAddress: settings.addressLine,
              addressLocality: settings.postalCity.replace(/^\d{2}-\d{3}\s*/, ""),
              postalCode: settings.postalCity.match(/^\d{2}-\d{3}/)?.[0],
              addressCountry: "PL",
            },
            ...(settings.email ? { email: settings.email } : {}),
            ...(seo.logo ? { logo: new URL(seo.logo, base).href } : {}),
            ...(seo.latitude && seo.longitude
              ? {
                  geo: {
                    "@type": "GeoCoordinates",
                    latitude: Number(seo.latitude),
                    longitude: Number(seo.longitude),
                  },
                }
              : {}),
            ...(seo.area
              ? {
                  areaServed: seo.area
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                }
              : {}),
            ...(seo.openingHours ? { openingHours: seo.openingHours.split(";").map((s) => s.trim()) } : {}),
            sameAs: [
              ...footer.socialLinks.filter((s) => s.visible && s.url).map((s) => s.url),
              ...(seo.businessProfile ? [seo.businessProfile] : []),
            ],
          },
        ],
      }}
    />
  );
}
async function ImageOverrides({ children }: { children: React.ReactNode }) {
  const overrides = await getPublishedImageOverrides();
  if (!Object.keys(overrides).length) return children;
  const registry = await getImageRegistry();
  return (
    <SeoImageProvider
      values={Object.fromEntries(
        registry.filter((i) => overrides[i.key]).map((i) => [i.key, overrides[i.key]]),
      )}
    >
      {children}
    </SeoImageProvider>
  );
}
export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <a
        href="#main"
        className="sr-only fixed left-5 top-3 z-[100] rounded bg-white px-4 py-3 text-forest focus:not-sr-only"
      >
        Przejdź do treści
      </a>
      <Suspense fallback={<SiteHeader />}>
        <GlobalHeader />
      </Suspense>
      <Suspense fallback={null}>
        <BusinessData />
      </Suspense>
      <Suspense fallback={null}>
        <ImageOverrides>{children}</ImageOverrides>
      </Suspense>
      <Suspense fallback={<div aria-hidden="true" className="min-h-[260px] bg-[#0f1c16]" />}>
        <GlobalFooter />
      </Suspense>
    </>
  );
}
