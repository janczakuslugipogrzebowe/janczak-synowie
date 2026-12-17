import { servicePath, publicServices, serviceRoutes } from "@/lib/offer/service-catalog";
import { pageMetadata } from "@/lib/seo/metadata";
import HomeContactSection from "@/components/home-contact/home-contact-section";
import { getPublishedHomeContact } from "@/lib/home-contact/data";
import HomeFaqSection from "@/components/home-faq/home-faq-section";
import { getPublishedHomeFaq } from "@/lib/home-faq/data";
import HomeGallerySection from "@/components/home-gallery/home-gallery-section";
import { getPublishedHomeGallery } from "@/lib/home-gallery/data";
import { getPublishedGalleryPhotos } from "@/lib/gallery/data";
import HomeDocumentsSection from "@/components/home-documents/home-documents-section";
import ObituariesDocumentsBoundary from "@/components/home-documents/obituaries-documents-boundary";
import { getPublishedHomeDocuments } from "@/lib/home-documents/data";
import { getPublishedDocumentsLibrary } from "@/lib/documents/data";
import HomeObituariesSection from "@/components/home-obituaries/home-obituaries-section";
import { getPublishedHomeObituaries } from "@/lib/home-obituaries/data";
import { getLatestObituaries } from "@/lib/obituaries/data";
import HomeFloristSection from "@/components/home-florist/home-florist-section";
import { getPublishedHomeFlorist } from "@/lib/home-florist/data";
import HomeServicesSection from "@/components/home-services/home-services-section";
import { getPublishedHomeServices } from "@/lib/home-services/data";
import { getPublishedOfferServices } from "@/lib/offer/services-data";
import HomeGuidanceSection from "@/components/home-guidance/home-guidance-section";
import { getPublishedHomeGuidance } from "@/lib/home-guidance/data";
import HomeAboutSection from "@/components/home-about/home-about-section";
import { getPublishedHomeAbout } from "@/lib/home-about/data";
import HeroSection from "@/components/hero/hero-section";
import { getPublishedHero } from "@/lib/hero/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";

export async function generateMetadata() {
  return pageMetadata("/", { title: "Zakład pogrzebowy w Żelazkowie" });
}

export default async function Home() {
  const galleryPromise = Promise.all([getPublishedHomeGallery(), getPublishedGalleryPhotos()]);
  const faqPromise = getPublishedHomeFaq();
  const contactPromise = getPublishedHomeContact();
  const documentsPromise = Promise.all([getPublishedHomeDocuments(), getPublishedDocumentsLibrary()]);
  const [hero, settings, about, guidance, services, offerCatalog, florist, obituaries, entries] =
    await Promise.all([
      getPublishedHero(),
      getPublishedSiteSettings(),
      getPublishedHomeAbout(),
      getPublishedHomeGuidance(),
      getPublishedHomeServices(),
      getPublishedOfferServices(),
      getPublishedHomeFlorist(),
      getPublishedHomeObituaries(),
      getLatestObituaries(),
    ]);
  const [homeDocuments, documentsLibrary] = await documentsPromise;

  const [gallerySettings, galleryPhotos] = await galleryPromise;
  const faq = await faqPromise;
  const contact = await contactPromise;

  return (
    <main id="main" className="min-h-dvh bg-forest-deep">
      <HeroSection data={hero} settings={settings} showWave={false} />
      <div className="relative z-40 -mt-[clamp(3.25rem,5vw,5.75rem)] lg:z-10">
        <HomeAboutSection data={about} showBottomWave={false} />
      </div>
      <HomeGuidanceSection data={guidance} settings={settings} followedByServices />
      <HomeServicesSection
        data={{
          ...services,
          services: services.services.map((card) => {
            const raw = card.offerTarget;
            const target = raw?.replace(/^\/oferta[#\/]/, "");
            const service = publicServices(offerCatalog).find(
              (s) => target && serviceRoutes(s).includes(target),
            );
            return service ? { ...card, offerTarget: servicePath(service) } : card;
          }),
        }}
        seoSources={services.services.map((card) => `home-service:${card.offerTarget || card.title}`)}
        joinsGuidance
        followedByFlorist
        validOfferTargets={[
          ...offerCatalog.items
            .filter(
              (item) =>
                item.visible && offerCatalog.categories.some((c) => c.id === item.categoryId && c.visible),
            )
            .map(servicePath),
          "/oferta#kwiaciarnia",
        ]}
      />
      <HomeFloristSection data={florist} joinsServices followedByObituaries />
      <ObituariesDocumentsBoundary>
        <HomeObituariesSection data={obituaries} entries={entries} joinsFlorist />
      </ObituariesDocumentsBoundary>
      <HomeDocumentsSection
        data={homeDocuments}
        documents={documentsLibrary}
        joinsObituaries
        followedByGallery
      />
      <HomeGallerySection data={gallerySettings} photos={galleryPhotos} joinsDocuments followedByFaq />
      <HomeFaqSection data={faq} joinsGallery followedByContact />
      <HomeContactSection data={contact} settings={settings} joinsFaq />
    </main>
  );
}
