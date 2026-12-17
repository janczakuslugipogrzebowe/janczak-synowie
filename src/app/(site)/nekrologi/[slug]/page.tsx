import { redirectMissing } from "@/lib/seo/manual-redirect";
import { pageKey, obituaryImagePath } from "@/lib/seo/registry-types";
import { pageMetadata } from "@/lib/seo/metadata";
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ObituaryDetails from "@/components/obituaries/obituary-details";
import SubpageContainer from "@/components/subpages/subpage-container";
import SubpageBottomCta from "@/components/subpages/subpage-bottom-cta";
import { getPublicObituary } from "@/lib/obituaries/data";
import { getPublishedSubpageBlock } from "@/lib/subpages/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const ob = await getPublicObituary(slug);
  if (!ob) return { title: "Nie znaleziono nekrologu", robots: { index: false, follow: false } };
  const title = `${ob.firstName} ${ob.lastName} – nekrolog`;
  const description = `Nekrolog: ${ob.firstName} ${ob.lastName}. Informacje o uroczystości pożegnalnej – Janczak i Synowie.`;
  const meta = await pageMetadata(
    `/nekrologi/${ob.slug}`,
    {
      title,
      description,
      index: ob.seoIndex,
      eligible: ob.seoIndex,
      image: obituaryImagePath(ob.slug),
      imageAlt: "Nekrolog – Janczak i Synowie",
    },
    undefined,
    pageKey("obituary", ob.id),
  );
  return { ...meta, openGraph: { ...meta.openGraph, type: "article" } };
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const [ob, bottom, settings] = await Promise.all([
    getPublicObituary(slug),
    getPublishedSubpageBlock("nekrologi", "bottom"),
    getPublishedSiteSettings(),
  ]);
  if (!ob) {
    await redirectMissing(`/nekrologi/${slug}`);
    notFound();
  }
  if (slug !== ob.slug) permanentRedirect(`/nekrologi/${ob.slug}`);
  return (
    <>
      <section
        aria-label="Szczegóły nekrologu"
        className="min-h-[65dvh] pb-[clamp(5rem,8vw,9rem)] pt-[clamp(8rem,12vw,12rem)]"
      >
        <SubpageContainer>
          <div data-seo-main-content="true" className="contents">
            <nav
              aria-label="Okruszki"
              className="mb-12 flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[.16em] text-[#795a32]"
            >
              <span aria-hidden="true" className="mr-1 h-px w-8 bg-[#b89860]" />
              <Link href="/" className="cursor-pointer hover:text-[#193027]">
                Strona główna
              </Link>
              <span aria-hidden="true">/</span>
              <Link href="/nekrologi" className="cursor-pointer hover:text-[#193027]">
                Nekrologi
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="normal-case text-[#5a6b5d]">
                {ob.firstName} {ob.lastName}
              </span>
            </nav>
            <ObituaryDetails entry={ob} />
          </div>
        </SubpageContainer>
      </section>
      <SubpageBottomCta data={bottom} settings={settings} />
    </>
  );
}

export default function ObituaryPage({ params }: Props) {
  return (
    <main id="main" className="bg-[#f8f4ec]">
      <Suspense
        fallback={
          <div
            role="status"
            className="min-h-[100svh] pt-[clamp(8rem,12vw,12rem)] text-center text-sm text-[#586b5d]"
          >
            Wczytywanie nekrologu…
          </div>
        }
      >
        <Content params={params} />
      </Suspense>
    </main>
  );
}
