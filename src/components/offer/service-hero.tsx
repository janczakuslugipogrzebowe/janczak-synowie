import Image from "next/image";
import { publicImageUrl } from "@/lib/public-images";
import Link from "next/link";
import { TbArrowUpRight, TbPhoneCall } from "react-icons/tb";
import SubpageContainer from "@/components/subpages/subpage-container";
import SectionEyebrow from "@/components/subpages/section-eyebrow";
import { safeOfferImage } from "@/lib/offer/schema";
import type { ManagedOfferService } from "@/lib/offer/service-catalog";
import { lightButton } from "./service-visuals";

export default function ServiceHero({
  item,
  phone,
  preview = false,
}: {
  item: ManagedOfferService;
  phone?: string;
  preview?: boolean;
}) {
  const image = !!item.imageUrl && safeOfferImage(item.imageUrl);
  const backgroundPosition = `${item.imagePositionX ?? 50}% ${item.imagePositionY ?? 50}%`;

  return (
    <header className="relative isolate overflow-hidden bg-[#193027] text-[#f8f4ec]">
      {image && (
        <>
          <Image
            src={publicImageUrl(item.imageUrl)}
            alt=""
            data-seo-decorative="true"
            fill
            sizes={preview ? "50vw" : "100vw"}
            loading="eager"
            fetchPriority={preview ? "auto" : "high"}
            className="-z-20 object-cover"
            style={{ objectPosition: backgroundPosition }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              backgroundImage:
                "linear-gradient(90deg, rgba(11, 24, 18, 0.88) 0%, rgba(16, 35, 26, 0.78) 36%, rgba(18, 44, 32, 0.58) 64%, rgba(13, 32, 23, 0.78) 100%)",
            }}
          />
        </>
      )}
      {!image ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 [background-image:radial-gradient(ellipse_at_90%_15%,rgba(230,201,145,.13),transparent_55%),radial-gradient(ellipse_at_0%_100%,#101e17,transparent_65%)]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_12%,rgba(230,201,145,.15),transparent_42%),radial-gradient(ellipse_at_0%_100%,rgba(11,20,15,.58),transparent_55%)]"
        />
      )}

      <SubpageContainer className={preview ? "py-7" : "py-[clamp(2.8rem,5vw,5.6rem)]"}>
        <nav
          aria-label="Okruszki"
          className="mb-[clamp(1.5rem,2.6vw,3rem)] flex flex-wrap items-center gap-x-3 gap-y-2 text-[.7rem] font-semibold uppercase tracking-[.13em] text-[#e6c991]"
        >
          <Link href="/" className="hover:underline">
            Strona główna
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/oferta" className="hover:underline">
            Oferta
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="normal-case tracking-normal text-white/75">
            {item.title}
          </span>
        </nav>

        <div className="max-w-[min(52rem,100%)]">
          <SectionEyebrow dark className="mb-5">
            {item.heroEyebrow ?? "Zakres naszej pomocy"}
          </SectionEyebrow>
          <h1
            className={`break-words font-display leading-[.99] tracking-[-.045em] ${preview ? "text-4xl" : "text-[clamp(3.1rem,5.4vw,6.2rem)]"}`}
          >
            {item.title || "Nazwa usługi"}
          </h1>
          {item.lead && (
            <p className="mt-6 max-w-[57ch] text-[clamp(1.03rem,1.35vw,1.28rem)] leading-[1.8] text-[#e4e6dc]/90">
              {item.lead}
            </p>
          )}

          {item.cta !== "none" && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link className={lightButton} href={item.cta === "documents" ? "/dokumenty" : "/kontakt"}>
                {item.cta === "documents" ? "Zobacz dokumenty" : "Skontaktuj się z nami"}
                <TbArrowUpRight className="size-5" aria-hidden="true" />
              </Link>
              {phone && (
                <a
                  href={`tel:${phone.replace(/[^+0-9]/g, "")}`}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#e6c991] hover:underline"
                >
                  <TbPhoneCall className="size-5" />
                  {phone}
                </a>
              )}
            </div>
          )}
        </div>
      </SubpageContainer>
    </header>
  );
}
