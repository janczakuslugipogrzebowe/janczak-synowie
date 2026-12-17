import { normalizePublicImages } from "../public-images.ts";
import { parseRedirects, type ManualRedirect } from "./redirects.ts";
export type PageSeo = {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  index: boolean;
  ogTitle?: string;
  ogDescription?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  canonicalPath?: string;
  follow?: boolean;
};
export const emptySeo = (): PageSeo => ({ title: "", description: "", image: "", imageAlt: "", index: true });
export const BASE_PAGES = [
  "/",
  "/o-nas",
  "/oferta",
  "/galeria",
  "/nekrologi",
  "/dokumenty",
  "/kontakt",
] as const;
export type SeoSettings = {
  enabled: boolean;
  siteName: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  logo: string;
  favicon?: string;
  titleTemplate?: string;
  openingHours?: string;
  verification: string;
  businessProfile: string;
  area: string;
  latitude: string;
  longitude: string;
  pages: Record<string, PageSeo>;
  redirects?: ManualRedirect[];
};
export const DEFAULT_SEO: SeoSettings = {
  enabled: false,
  siteName: "Janczak i Synowie",
  title: "Zakład pogrzebowy w Żelazkowie",
  description:
    "Janczak i Synowie – rodzinna firma pogrzebowa z Żelazkowa. Kontakt i informacje o usługach pogrzebowych.",
  image: "",
  imageAlt: "",
  logo: "",
  favicon: "",
  titleTemplate: "%s | %brand%",
  openingHours: "",
  verification: "",
  businessProfile: "",
  area: "",
  latitude: "",
  longitude: "",
  pages: {},
  redirects: [],
};
function obj(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("Nieprawidłowy formularz SEO.");
  return x as Record<string, unknown>;
}
function str(x: unknown, max = 500) {
  if (typeof x !== "string" || x.length > max || /[\u0000-\u001f\u007f]/.test(x))
    throw new Error("Nieprawidłowe pole tekstowe SEO.");
  return x.trim();
}
export function seoImage(x: unknown) {
  const s = str(x, 800);
  if (!s) return s;
  if (/^\/[a-zA-Z0-9][a-zA-Z0-9/_-]*\.(png|jpe?g|webp|avif|ico)$/i.test(s) && !s.includes("//")) return s;
  const u = new URL(s);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    !u.hostname.endsWith(".public.blob.vercel-storage.com")
  )
    throw new Error("Niedozwolony obraz SEO.");
  return s;
}
export function parsePageSeo(x: unknown): PageSeo {
  x = normalizePublicImages(x);
  const v = obj(x);
  if (typeof v.index !== "boolean") throw new Error("Nieprawidłowa indeksacja.");
  return {
    title: str(v.title, 200),
    description: str(v.description, 500),
    image: seoImage(v.image),
    imageAlt: str(v.imageAlt, 300),
    index: v.index,
    ...(v.ogTitle !== undefined ? { ogTitle: str(v.ogTitle, 200) } : {}),
    ...(v.ogDescription !== undefined ? { ogDescription: str(v.ogDescription, 500) } : {}),
    ...(v.twitterTitle !== undefined ? { twitterTitle: str(v.twitterTitle, 200) } : {}),
    ...(v.twitterDescription !== undefined ? { twitterDescription: str(v.twitterDescription, 500) } : {}),
    ...(v.twitterImage !== undefined ? { twitterImage: seoImage(v.twitterImage) } : {}),
    ...(v.canonicalPath !== undefined ? { canonicalPath: parseCanonical(v.canonicalPath) } : {}),
    ...(v.follow !== undefined ? { follow: parseFollow(v.follow) } : {}),
  };
}
export function parseSeo(x: unknown): SeoSettings {
  x = normalizePublicImages(x);
  const v = obj(x);
  if (typeof v.enabled !== "boolean") throw new Error("Nieprawidłowa indeksacja.");
  const pages = Object.entries(obj(v.pages));
  if (pages.length > 200) throw new Error("Za dużo ustawień podstron.");
  const clean: Record<string, PageSeo> = {};
  for (const [k, p] of pages) {
    if (!BASE_PAGES.includes(k as (typeof BASE_PAGES)[number]) && !/^\/galeria\/[a-z0-9-]{1,90}$/.test(k))
      throw new Error("Niedozwolony adres podstrony.");
    clean[k] = parsePageSeo(p);
  }
  const siteName = str(v.siteName, 100);
  if (!siteName) throw new Error("Podaj nazwę witryny.");
  const latitude = str(v.latitude, 24),
    longitude = str(v.longitude, 24);
  if (
    Boolean(latitude) !== Boolean(longitude) ||
    (latitude &&
      (!Number.isFinite(Number(latitude)) ||
        Math.abs(Number(latitude)) > 90 ||
        !Number.isFinite(Number(longitude)) ||
        Math.abs(Number(longitude)) > 180))
  )
    throw new Error("Podaj poprawne współrzędne.");
  const businessProfile = str(v.businessProfile, 800);
  if (
    businessProfile &&
    (!/^https:\/\//.test(businessProfile) ||
      ![
        "google.com",
        "www.google.com",
        "maps.google.com",
        "maps.app.goo.gl",
        "g.page",
        "business.google.com",
      ].includes(new URL(businessProfile).hostname))
  )
    throw new Error("Podaj poprawny link do wizytówki Google.");
  const titleTemplate = str(v.titleTemplate ?? "%s | %brand%", 120);
  if ((titleTemplate.match(/%s/g) ?? []).length !== 1 || (titleTemplate.match(/%brand%/g) ?? []).length > 1)
    throw new Error("Szablon wymaga dokładnie jednego %s, opcjonalnie %brand%.");
  const openingHours = str(v.openingHours ?? "", 500);
  if (
    openingHours &&
    openingHours
      .split(";")
      .some(
        (x) =>
          !/^(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))? (?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/.test(
            x.trim(),
          ),
      )
  )
    throw new Error("Godziny w formacie Mo-Fr 09:00-17:00; Sa 09:00-13:00.");
  return {
    enabled: v.enabled,
    siteName,
    title: str(v.title, 200),
    description: str(v.description),
    image: seoImage(v.image),
    imageAlt: str(v.imageAlt, 300),
    logo: seoImage(v.logo),
    favicon: seoImage(v.favicon ?? ""),
    titleTemplate,
    openingHours,
    verification: str(v.verification, 200),
    businessProfile,
    area: str(v.area, 500),
    latitude,
    longitude,
    pages: clean,
    redirects: parseRedirects(v.redirects),
  };
}

function parseFollow(x: unknown) {
  if (typeof x !== "boolean") throw new Error("Nieprawidłowa dyrektywa follow.");
  return x;
}
function parseCanonical(x: unknown) {
  const s = str(x, 220);
  if (s && s !== "/" && !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(s))
    throw new Error("Canonical musi być wewnętrzną ścieżką publiczną.");
  return s;
}
