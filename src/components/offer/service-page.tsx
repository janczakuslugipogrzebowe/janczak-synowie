import Link from "next/link";
import { TbArrowUpRight, TbCheck, TbFileText, TbPlus, TbPhoneCall } from "react-icons/tb";
import type { ManagedOfferService, ServiceBlock, ServiceBlockEntry } from "@/lib/offer/service-catalog";
import SubpageContainer from "@/components/subpages/subpage-container";
import SectionEyebrow from "@/components/subpages/section-eyebrow";
import SubpageBottomCta from "@/components/subpages/subpage-bottom-cta";
import type { SubpageBlock } from "@/lib/subpages/schema";
import type { SiteSettings } from "@/lib/settings/schema";
import { safeOfferImage } from "@/lib/offer/schema";
import GalleryPhotoGrid from "@/components/gallery/gallery-photo-grid";
import { consistentImageAlts } from "@/lib/seo/image-fallback";
import ServiceHero from "./service-hero";
import {
  IconMedallion,
  OfferPhoto,
  ServiceCard,
  displayHeading,
  prose,
  lightButton,
} from "./service-visuals";
type Album = { id: string; slug: string; title: string; coverUrl: string };
type Document = { id: string; title: string; href: string };
const makeBlock = (
  id: string,
  kind: ServiceBlock["kind"],
  title: string,
  props: Partial<ServiceBlock> = {},
): ServiceBlock => ({ id, kind, title, text: "", imageUrl: "", imageAlt: "", items: [], ...props });
function SectionHeader({
  block,
  center = false,
  dark = false,
}: {
  block: ServiceBlock;
  center?: boolean;
  dark?: boolean;
}) {
  return (
    <div className={`max-w-[740px] ${center ? "mx-auto text-center" : ""}`}>
      <SectionEyebrow dark={dark} className={`mb-4 ${center ? "justify-center" : ""}`}>
        {block.eyebrow}
      </SectionEyebrow>
      {block.title && <h2 className={displayHeading}>{block.title}</h2>}
      {block.text && (
        <p
          className={`${prose} ${block.title ? "mt-5" : ""} ${dark ? "text-[#e4e6dc]/90" : "text-[#526356]"}`}
        >
          {block.text}
        </p>
      )}
    </div>
  );
}
function Entries({
  entries,
  kind,
  dark,
  source,
}: {
  source: string;
  entries: ServiceBlockEntry[];
  kind: ServiceBlock["kind"];
  dark: boolean;
}) {
  return (
    <div
      className={`mt-10 grid w-full gap-5 ${entries.length === 1 ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : entries.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}
    >
      {entries.map((e, i) => (
        <div
          key={i}
          className={`min-w-0 overflow-hidden rounded-xl border ${dark ? "border-[#e6c991]/25 bg-[#24392e]" : "border-[#dcd2bf] bg-[#fffdf8] shadow-[0_12px_30px_rgba(27,40,28,.045)]"}`}
        >
          {e.imageUrl && safeOfferImage(e.imageUrl) && (
            <div className="p-3 pb-0">
              <OfferPhoto
                source={source}
                src={e.imageUrl}
                alt={e.imageAlt}
                shape={kind === "catalog" ? "arch" : "soft"}
              />
            </div>
          )}
          {(e.title || e.description || kind === "cards") && (
            <div className="p-6 sm:p-7">
              {kind === "cards" && (
                <div className="mb-5">
                  <IconMedallion icon={e.icon} dark={dark} />
                </div>
              )}
              {e.title && (
                <h3 className="font-display text-[clamp(1.65rem,2.1vw,2.2rem)] leading-tight tracking-tight">
                  {e.title}
                </h3>
              )}
              {e.description && (
                <p
                  className={`mt-3 whitespace-pre-line text-[.98rem] leading-[1.8] ${dark ? "text-white/80" : "text-[#526356]"}`}
                >
                  {e.description}
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
function BlockContent({
  block,
  related,
  albums,
  documents,
  phone,
  dark,
  source,
}: {
  source: string;
  block: ServiceBlock;
  related: ManagedOfferService[];
  albums: Album[];
  documents: Document[];
  phone?: string;
  dark: boolean;
}) {
  const entries = consistentImageAlts(block.entries ?? []).filter(
    (e) => e.title.trim() || e.description.trim() || (e.imageUrl && safeOfferImage(e.imageUrl)),
  );
  const items = block.items.filter((x) => x.trim());
  const list = entries.length
    ? entries
    : items.map((title) => ({ title, description: "", imageUrl: "", imageAlt: "" }));
  switch (block.kind) {
    case "photo":
      return (
        <div
          className={`w-full ${block.imageUrl && safeOfferImage(block.imageUrl) ? "grid items-center gap-8 md:grid-cols-2 lg:gap-[clamp(3rem,6vw,7rem)]" : ""}`}
        >
          {block.imageUrl && safeOfferImage(block.imageUrl) && (
            <div
              className={`relative mx-auto w-full max-w-[500px] p-3 md:mx-0 ${block.imageSide === "right" ? "md:order-2 md:justify-self-end" : "md:justify-self-start"}`}
            >
              <div
                aria-hidden="true"
                className={`absolute inset-0 border ${dark ? "border-[#e6c991]/40" : "border-[#b89860]/45"} ${block.shape === "arch" ? "rounded-t-[48%] rounded-b-2xl" : "rounded-2xl"}`}
              />
              <OfferPhoto
                source={source}
                src={block.imageUrl}
                alt={block.imageAlt}
                x={block.positionX}
                y={block.positionY}
                shape={block.shape}
              />
            </div>
          )}
          <SectionHeader block={block} dark={dark} />
        </div>
      );
    case "cards":
    case "catalog":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          {!!list.length && <Entries source={source} entries={list} kind={block.kind} dark={dark} />}
        </>
      );
    case "gallery":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          {!!entries.filter((e) => e.imageUrl && safeOfferImage(e.imageUrl)).length && (
            <div className="mt-10 w-full">
              <GalleryPhotoGrid
                seoSource={source}
                photos={entries
                  .filter((e) => e.imageUrl && safeOfferImage(e.imageUrl))
                  .map((e, i) => ({
                    id: `${block.id}-${i}`,
                    title: e.title,
                    description: e.description,
                    alt: e.imageAlt,
                    imageUrl: e.imageUrl,
                    published: true,
                    createdAt: "",
                  }))}
              />
            </div>
          )}
          {!!albums.length && (
            <div className="mt-8 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {albums.map((a) => (
                <Link key={a.id} href={`/galeria/${a.slug}`} className="group min-w-0">
                  <OfferPhoto source={`album-cover:${a.id}`} src={a.coverUrl} shape="soft" />
                  <span className="mt-3 inline-flex items-center gap-2 font-semibold">
                    {a.title}
                    <TbArrowUpRight className="size-4 text-[#b89860]" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      );
    case "steps":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          <ol className="mt-10 grid w-full gap-0 sm:gap-1">
            {list.map((e, i) => (
              <li
                className={`grid grid-cols-[auto_1fr] items-start gap-5 border-b py-6 sm:gap-9 ${dark ? "border-[#e6c991]/20" : "border-[#b89860]/25"}`}
                key={i}
              >
                <span
                  className={`font-display text-[clamp(2.6rem,4.2vw,4.4rem)] leading-none tracking-tight ${dark ? "text-[#e6c991]" : "text-[#795a32]"}`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[clamp(1.65rem,2.2vw,2.4rem)] leading-tight">{e.title}</h3>
                  {e.description && (
                    <p className={`${prose} mt-2 ${dark ? "text-white/80" : "text-[#526356]"}`}>
                      {e.description}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      );
    case "checklist":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          <ul className="mt-8 grid w-full gap-x-12 gap-y-4 sm:grid-cols-2">
            {list.map((e, i) => (
              <li
                key={i}
                className={`flex items-start gap-4 border-b pb-4 ${dark ? "border-white/15" : "border-[#b89860]/25"}`}
              >
                <span
                  className={`mt-1 grid size-8 shrink-0 place-items-center rounded-full ${dark ? "bg-[#e6c991]/15 text-[#e6c991]" : "bg-[#e8dfcb] text-[#92703e]"}`}
                >
                  <TbCheck className="size-5" />
                </span>
                <div>
                  <h3 className="font-semibold leading-relaxed">{e.title}</h3>
                  {e.description && (
                    <p className="mt-1 text-sm leading-relaxed opacity-85">{e.description}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      );
    case "notice":
      return (
        <div
          className={`flex w-full flex-col items-start gap-5 rounded-2xl border p-7 sm:flex-row sm:p-10 ${dark ? "border-[#e6c991]/40 bg-white/5" : "border-[#b89860]/35 bg-[#fffdf8]"}`}
        >
          <IconMedallion icon="info" dark={dark} />
          <SectionHeader block={block} dark={dark} />
        </div>
      );
    case "faq":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          <div className="mt-9 w-full">
            {list
              .filter((e) => e.title && e.description)
              .map((e, i) => (
                <details
                  key={i}
                  className={`group border-b ${dark ? "border-white/20" : "border-[#c9baa1]"}`}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 font-semibold leading-relaxed [&::-webkit-details-marker]:hidden">
                    <span>{e.title}</span>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#b89860]/60 text-[#b89860]">
                      <TbPlus className="size-5 transition-transform group-open:rotate-45 motion-reduce:transition-none" />
                    </span>
                  </summary>
                  <p className={`${prose} max-w-[70ch] pb-6 ${dark ? "text-white/85" : "text-[#526356]"}`}>
                    {e.description}
                  </p>
                </details>
              ))}
          </div>
        </>
      );
    case "documents":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          <div className="mt-7 w-full space-y-3">
            {documents.map((d) => (
              <a
                href={d.href}
                key={d.id}
                className={`group flex items-center gap-4 rounded-lg border p-5 ${dark ? "border-white/20 hover:bg-white/10" : "border-[#dcd2bf] bg-[#fffdf8] hover:border-[#b89860]"}`}
              >
                <TbFileText className="size-6 shrink-0 text-[#b89860]" />
                <span className="flex-1 font-semibold">{d.title}</span>
                <TbArrowUpRight className="size-5 shrink-0 text-[#b89860]" />
              </a>
            ))}
            <Link
              href="/dokumenty"
              className="inline-flex items-center gap-2 pt-3 font-semibold underline decoration-[#b89860] underline-offset-4"
            >
              Przejdź do biblioteki dokumentów <TbArrowUpRight />
            </Link>
          </div>
        </>
      );
    case "related":
      return (
        <>
          <SectionHeader block={block} dark={dark} />
          <div className="mt-10 grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((s) => (
              <ServiceCard key={s.id} item={s} dark={dark} />
            ))}
          </div>
          <div className="mt-9 text-center">
            <Link
              href="/oferta"
              className="inline-flex items-center gap-2 font-bold underline decoration-[#b89860] underline-offset-4"
            >
              Zobacz pełną ofertę <TbArrowUpRight />
            </Link>
          </div>
        </>
      );
    case "contact":
      return (
        <div className="flex w-full flex-col items-start gap-7 md:flex-row md:items-center md:justify-between">
          <SectionHeader block={block} dark={dark} />
          <div className="flex shrink-0 flex-col items-start gap-4">
            <Link className={lightButton} href="/kontakt">
              Skontaktuj się z nami <TbArrowUpRight />
            </Link>
            {phone && (
              <a
                href={`tel:${phone.replace(/[^+0-9]/g, "")}`}
                className="inline-flex items-center gap-2 font-semibold hover:underline"
              >
                <TbPhoneCall />
                {phone}
              </a>
            )}
          </div>
        </div>
      );
    default:
      return block.title && block.text ? (
        <div className="grid items-end gap-7 lg:grid-cols-[1.1fr_.65fr] lg:gap-16">
          <SectionHeader block={{ ...block, text: "" }} dark={dark} />
          <p className={`${prose} max-w-[65ch] pb-2 ${dark ? "text-[#e4e6dc]/90" : "text-[#526356]"}`}>
            {block.text}
          </p>
        </div>
      ) : (
        <SectionHeader block={block} dark={dark} />
      );
  }
}
export function collectServiceBlocks(
  item: ManagedOfferService,
  related: ManagedOfferService[],
  albums: Album[],
  documents: Document[],
) {
  const custom = item.blocks ?? [];
  const has = (kind: ServiceBlock["kind"]) => custom.some((b) => b.kind === kind);
  const blocks: ServiceBlock[] = [];
  if (item.details)
    blocks.push(
      makeBlock("legacy-intro", "text", "Z troską o każdy szczegół", {
        text: item.details,
        eyebrow: "Zakres usługi",
      }),
    );
  if (item.bullets.length)
    blocks.push(
      makeBlock("legacy-scope", "checklist", "W czym możemy pomóc?", { items: item.bullets, tone: "sand" }),
    );
  if (item.note) blocks.push(makeBlock("legacy-note", "notice", "Warto wiedzieć", { text: item.note }));
  blocks.push(...custom);
  if (albums.length && !has("gallery"))
    blocks.push(makeBlock("legacy-gallery", "gallery", "Galeria", { eyebrow: "Zobacz więcej" }));
  if (documents.length && !has("documents"))
    blocks.push(makeBlock("legacy-documents", "documents", "Przydatne dokumenty", { tone: "sand" }));
  if (item.faq.length)
    blocks.push(
      makeBlock("legacy-faq", "faq", "Najczęściej zadawane pytania", {
        eyebrow: "Warto wiedzieć",
        entries: item.faq.map((f) => ({
          title: f.question,
          description: f.answer,
          imageUrl: "",
          imageAlt: "",
        })),
      }),
    );
  if (related.length && !has("related"))
    blocks.push(
      makeBlock("legacy-related", "related", "W czym jeszcze możemy Państwu pomóc?", {
        eyebrow: "Kompleksowa pomoc",
        tone: "sand",
      }),
    );
  return blocks.filter((b) => {
    if (b.enabled === false) return false;
    const entries = (b.entries ?? []).some(
      (e) => e.title.trim() || e.description.trim() || (e.imageUrl && safeOfferImage(e.imageUrl)),
    );
    if (b.kind === "related") return related.length > 0;
    if (b.kind === "gallery")
      return !!b.entries?.some((e) => e.imageUrl && safeOfferImage(e.imageUrl)) || albums.length > 0;
    if (b.kind === "faq") return !!b.entries?.some((e) => e.title.trim() && e.description.trim());
    if (b.kind === "documents" || b.kind === "contact") return true;
    if (["cards", "catalog", "steps", "checklist"].includes(b.kind))
      return entries || b.items.some((x) => x.trim());
    return !!(b.text.trim() || (b.kind === "photo" && b.imageUrl && safeOfferImage(b.imageUrl)));
  });
}
export default function ServicePageContent({
  item,
  related = [],
  phone,
  albums = [],
  documents = [],
  preview = false,
  bottom,
  settings,
}: {
  item: ManagedOfferService;
  related?: ManagedOfferService[];
  phone?: string;
  albums?: Album[];
  documents?: Document[];
  preview?: boolean;
  bottom?: SubpageBlock;
  settings?: SiteSettings;
}) {
  const blocks = collectServiceBlocks(item, related, albums, documents);
  return (
    <article data-seo-main-content="true" className="bg-[#f8f4ec] text-[#193027]">
      <ServiceHero item={item} phone={phone} preview={preview} />
      {blocks.map((b, i) => {
        const tone = b.tone ?? "ivory",
          dark = tone === "forest",
          sameBefore = i > 0 && (blocks[i - 1].tone ?? "ivory") === tone;
        return (
          <section
            key={b.id}
            className={`relative isolate ${dark ? "bg-[#193027] text-[#f8f4ec] [background-image:radial-gradient(ellipse_at_90%_0%,rgba(230,201,145,.08),transparent_60%)]" : tone === "sand" ? "bg-[#eee8dc]" : "bg-[#f8f4ec]"}`}
          >
            <SubpageContainer
              className={
                preview
                  ? "py-7"
                  : `${b.density === "compact" ? "pb-[clamp(2rem,4vw,4rem)]" : "pb-[clamp(3.2rem,5.5vw,6rem)]"} ${sameBefore ? "pt-[clamp(1.5rem,2vw,2.5rem)]" : b.density === "compact" ? "pt-[clamp(2rem,4vw,4rem)]" : "pt-[clamp(3.2rem,5.5vw,6rem)]"}`
              }
            >
              <BlockContent
                source={`service-block:${item.id}:${b.id}`}
                block={b}
                related={related}
                albums={albums}
                documents={documents}
                phone={phone}
                dark={dark}
              />
            </SubpageContainer>
          </section>
        );
      })}
      {bottom && settings && <SubpageBottomCta data={bottom} settings={settings} preview={preview} />}
    </article>
  );
}
