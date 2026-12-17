import { pageMetadata } from "@/lib/seo/metadata";
import type { Metadata } from "next";
import SubpageHero from "@/components/subpages/subpage-hero";
import SubpageBottomCta from "@/components/subpages/subpage-bottom-cta";
import { getPublishedSubpageBlock } from "@/lib/subpages/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";
import { getPublishedOfferSection } from "@/lib/offer/data";
import { getPublishedOfferServices } from "@/lib/offer/services-data";
import {
  OfferFormalitiesSection,
  OfferProcessSection,
  OfferFloristSection,
} from "@/components/offer/offer-sections";
import OfferOverview from "@/components/offer/offer-overview";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/oferta", {
    title: "Oferta usług pogrzebowych",
    description:
      "Poznaj aktualny zakres usług Janczak i Synowie w Żelazkowie. Informacje o ofercie oraz dane kontaktowe.",
  });
}
export default async function OfferPage() {
  const [hero, intro, catalog, services, formalities, process, florist, bottom, settings] = await Promise.all(
    [
      getPublishedSubpageBlock("oferta", "hero"),
      getPublishedOfferSection("intro"),
      getPublishedOfferSection("catalog"),
      getPublishedOfferServices(),
      getPublishedOfferSection("formalities"),
      getPublishedOfferSection("process"),
      getPublishedOfferSection("florist"),
      getPublishedSubpageBlock("oferta", "bottom"),
      getPublishedSiteSettings(),
    ],
  );
  return (
    <main id="main">
      <SubpageHero data={hero} />
      <OfferOverview intro={intro} heading={catalog} catalog={services} />
      <OfferFormalitiesSection data={formalities} />
      <OfferProcessSection data={process} />
      <OfferFloristSection data={florist} />
      <SubpageBottomCta data={bottom} settings={settings} />
    </main>
  );
}
