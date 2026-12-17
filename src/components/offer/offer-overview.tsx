import { publicServices, visibleOfferCategories, type ServiceCatalog } from "@/lib/offer/service-catalog";
import type { OfferIntro, OfferCatalog } from "@/lib/offer/schema";
import SubpageContainer from "@/components/subpages/subpage-container";
import SectionEyebrow from "@/components/subpages/section-eyebrow";
import { ServiceCard, displayHeading } from "./service-visuals";
export default function OfferOverview({
  intro,
  heading,
  catalog,
  preview = false,
}: {
  intro: OfferIntro;
  heading: OfferCatalog;
  catalog: ServiceCatalog;
  preview?: boolean;
}) {
  const services = publicServices(catalog),
    categories = visibleOfferCategories(catalog);
  return (
    <section className="relative isolate bg-[#f8f4ec] text-[#193027] [background-image:radial-gradient(ellipse_at_0%_10%,rgba(184,152,96,.11),transparent_35%),radial-gradient(ellipse_at_100%_75%,rgba(25,48,39,.06),transparent_35%)]">
      <SubpageContainer className={preview ? "py-8" : "py-[clamp(4rem,7vw,8rem)]"}>
        <div className="grid items-end gap-7 lg:grid-cols-[1.1fr_.65fr] lg:gap-16">
          <div className="min-w-0">
            <SectionEyebrow className="mb-5">{intro.eyebrow}</SectionEyebrow>
            <h2
              className="max-w-[940px] font-display leading-[1.07] tracking-[-.04em]"
              style={{
                fontSize: `clamp(2.5rem,${(4.5 * intro.headingScale) / 100}vw,${(4.7 * intro.headingScale) / 100}rem)`,
              }}
            >
              {intro.title}
            </h2>
          </div>
          {intro.description && (
            <p className="max-w-[65ch] whitespace-pre-line pb-2 text-[clamp(1rem,1.1vw,1.2rem)] leading-[1.85] text-[#526356]">
              {intro.description}
            </p>
          )}
        </div>
        <div className="mt-14 border-t border-[#b89860]/35 pt-12">
          <SectionEyebrow className="mb-4">{heading.eyebrow}</SectionEyebrow>
          <h2 className={displayHeading}>{heading.title}</h2>
          <p className="mt-4 max-w-[70ch] leading-[1.8] text-[#526356]">{heading.description}</p>
          {categories.length > 1 && (
            <nav aria-label="Kategorie usług" className="mt-7 flex flex-wrap gap-3">
              {categories.map((c) => (
                <a
                  key={c.id}
                  href={`#kategoria-${c.id}`}
                  className="rounded-full border border-[#b89860]/50 px-4 py-2 text-sm font-semibold text-[#193027] transition-colors hover:bg-[#e8dfcb]"
                >
                  {c.title}
                </a>
              ))}
            </nav>
          )}
        </div>
        {categories.map((c, i) => {
          const items = services.filter((s) => s.categoryId === c.id);
          return (
            <section key={c.id} id={`kategoria-${c.id}`} className="mt-[clamp(3rem,5vw,5.5rem)] scroll-mt-28">
              <div className="flex items-start gap-5 border-b border-[#b89860]/35 pb-5">
                <span className="font-display text-[clamp(2.4rem,4vw,3.8rem)] leading-none text-[#a78653]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[clamp(2rem,3vw,3.2rem)] leading-tight tracking-tight">
                    {c.title}
                  </h3>
                  {c.description && (
                    <p className="mt-2 max-w-[70ch] leading-relaxed text-[#526356]">{c.description}</p>
                  )}
                </div>
              </div>
              <div className="mt-8 grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((s) => (
                  <ServiceCard key={s.id} item={s} anchor />
                ))}
              </div>
            </section>
          );
        })}
        {!services.length && (
          <p className="mt-12 text-center text-[#526356]">
            Szczegóły aktualnej oferty można uzyskać, kontaktując się z nami.
          </p>
        )}
      </SubpageContainer>
    </section>
  );
}
