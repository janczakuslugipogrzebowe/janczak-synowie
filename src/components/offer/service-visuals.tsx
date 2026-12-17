import { knownServicePhotoAlt } from "@/lib/public-images";
import ManagedImage from "@/components/seo/managed-image";
import Link from "next/link";
import {
  TbArrowUpRight,
  TbCheck,
  TbFlower,
  TbHeartHandshake,
  TbFileText,
  TbPhoneCall,
  TbTruck,
  TbBox,
  TbClock,
  TbMapPin,
  TbInfoCircle,
} from "react-icons/tb";
import type { ManagedOfferService, ServiceBlockEntry } from "@/lib/offer/service-catalog";
import { servicePath } from "@/lib/offer/service-catalog";
import { safeOfferImage } from "@/lib/offer/schema";
export const icons = {
  heart: TbHeartHandshake,
  file: TbFileText,
  flower: TbFlower,
  phone: TbPhoneCall,
  truck: TbTruck,
  box: TbBox,
  check: TbCheck,
  clock: TbClock,
  location: TbMapPin,
  info: TbInfoCircle,
};
export const photoSizes =
  "(max-width: 639px) 90vw, (max-width: 1023px) 45vw, (max-width: 1919px) 30vw, (max-width: 2559px) 29vw, 28vw";
export const displayHeading =
  "font-display text-[clamp(2.15rem,3.8vw,4.1rem)] leading-[1.08] tracking-[-.035em]";
export const prose = "whitespace-pre-line text-[clamp(1rem,1.05vw,1.16rem)] leading-[1.85]";
export const lightButton =
  "group inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-full bg-[#E6C991] px-7 py-3 text-sm font-bold text-[#15251c] transition-colors hover:bg-[#f4dda9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B89860]";
export function IconMedallion({
  icon = "heart",
  dark = false,
}: {
  icon?: ServiceBlockEntry["icon"];
  dark?: boolean;
}) {
  const Icon = icons[icon ?? "heart"] ?? TbHeartHandshake;
  return (
    <span
      className={`grid size-12 shrink-0 place-items-center rounded-full border ${dark ? "border-[#e6c991]/45 bg-[#e6c991]/10 text-[#e6c991]" : "border-[#b89860]/35 bg-[#f0e8d7] text-[#92703e]"}`}
    >
      <Icon aria-hidden="true" className="size-6" />
    </span>
  );
}
export function OfferPhoto({
  src,
  source = "",
  alt = "",
  shape = "soft",
  x = 50,
  y = 50,
  hero = false,
}: {
  src: string;
  source?: string;
  alt?: string;
  shape?: "arch" | "soft";
  x?: number;
  y?: number;
  hero?: boolean;
}) {
  if (!src || !safeOfferImage(src)) return null;
  return (
    <div
      className={`relative isolate w-full overflow-hidden bg-[#dfd7c8] ${hero ? "aspect-[5/4] max-h-[470px] sm:aspect-[4/3] lg:aspect-[5/6] lg:max-h-[470px]" : "aspect-[4/3] max-h-[440px]"} ${shape === "arch" ? "rounded-t-[48%] rounded-b-2xl" : "rounded-2xl"}`}
    >
      <ManagedImage
        source={source}
        src={src}
        alt={alt}
        fill
        sizes={
          hero
            ? "(max-width: 639px) 90vw, (max-width: 1919px) 380px, 460px"
            : "(max-width: 639px) 90vw, 500px"
        }
        preload={hero}
        className="object-cover"
        style={{ objectPosition: `${x}% ${y}%` }}
      />
    </div>
  );
}
export function ServiceCard({
  item,
  dark = false,
  anchor = false,
}: {
  item: ManagedOfferService;
  dark?: boolean;
  anchor?: boolean;
}) {
  const hasImage = !!item.imageUrl && safeOfferImage(item.imageUrl);
  return (
    <Link
      href={servicePath(item)}
      id={anchor ? item.id : undefined}
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-b-xl border transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0 ${hasImage ? "rounded-t-[44%]" : "rounded-t-xl"} ${dark ? "border-[#e4c894]/25 bg-[#24392e] text-[#f8f4ec] hover:border-[#e4c894]/60" : "border-[#dcd2bf] bg-[#fffdf8] text-[#193027] shadow-[0_12px_35px_rgba(27,40,28,.06)] hover:border-[#b89860] hover:shadow-[0_18px_42px_rgba(27,40,28,.12)]"}`}
    >
      {hasImage && (
        <div className="relative aspect-[5/3] max-h-[360px] overflow-hidden 3xl:max-h-[420px]">
          <ManagedImage
            source={`service-card:${item.id}`}
            src={item.imageUrl}
            alt={item.imageAlt?.trim() || knownServicePhotoAlt(item.imageUrl)}
            fill
            sizes={photoSizes}
            className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:group-hover:scale-100"
            style={{ objectPosition: `${item.imagePositionX}% ${item.imagePositionY}%` }}
          />
        </div>
      )}
      <div
        className={`relative flex flex-1 flex-col items-center px-6 pb-7 text-center ${hasImage ? "pt-10" : "pt-8"}`}
      >
        <div className={hasImage ? "absolute -top-6 rounded-full ring-4 ring-[#f8f4ec]" : "mb-4"}>
          <IconMedallion
            icon={
              item.categoryId.includes("transport")
                ? "truck"
                : item.categoryId.includes("wyposazenie")
                  ? "box"
                  : "heart"
            }
            dark={dark}
          />
        </div>
        <h3 className="font-display text-[clamp(1.7rem,2.1vw,2.25rem)] leading-[1.12] tracking-tight">
          {item.title}
        </h3>
        {item.lead && (
          <p
            className={`mx-auto mt-4 max-w-[36ch] flex-1 text-sm leading-[1.75] ${dark ? "text-white/80" : "text-[#59695d]"}`}
          >
            {item.lead}
          </p>
        )}
        <span
          className={`mt-6 inline-flex items-center gap-2 border-b pb-1 text-sm font-bold ${dark ? "border-[#e4c894]/45 text-[#e4c894]" : "border-[#b89860]/40 text-[#876333]"}`}
        >
          Poznaj szczegóły{" "}
          <TbArrowUpRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </span>
      </div>
    </Link>
  );
}
