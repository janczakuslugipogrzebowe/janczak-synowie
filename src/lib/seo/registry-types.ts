import { stablePublicImageKey } from "../public-images.ts";
import type { PageSeo } from "./schema";
export type PageFallback = {
  title: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  index?: boolean;
  eligible?: boolean;
};
export type SeoPage = {
  id: string;
  path: string;
  label: string;
  kind: "page" | "service" | "album" | "obituary";
  fallback: PageFallback;
  legacy?: PageSeo;
  aliases?: string[];
  updatedAt?: string;
};
export type SeoImageUse = {
  key: string;
  source: string;
  src: string;
  alt: string;
  label: string;
  paths: string[];
};
export type SeoRecord<T> = { published: T | null; draft: T | null; revision: string };
export type ImageSeo = { alt: string; decorative: boolean };
export const imageKey = (source: string, src: string) => `${source}|${stablePublicImageKey(src)}`;
export const obituaryImagePath = (slug: string) => `/nekrologi/${encodeURIComponent(slug)}/social-image`;
export const pageKey = (kind: SeoPage["kind"], id: string) => `${kind}:${id}`;
export const BASE_FALLBACKS: Record<string, PageFallback> = {
  "/": { title: "Zakład pogrzebowy w Żelazkowie" },
  "/o-nas": {
    title: "O nas",
    description:
      "Poznaj rodzinną firmę pogrzebową Janczak i Synowie z Żelazkowa: historię działalności, ludzi, podejście do rodzin i lokalne korzenie.",
  },
  "/oferta": {
    title: "Oferta usług pogrzebowych",
    description:
      "Poznaj aktualny zakres usług Janczak i Synowie w Żelazkowie. Informacje o ofercie oraz dane kontaktowe.",
  },
  "/galeria": {
    title: "Galeria",
    description: "Poznaj naszą siedzibę, pojazdy, wyposażenie i oprawę florystyczną uroczystości.",
  },
  "/nekrologi": {
    title: "Nekrologi",
    description: "Nekrologi i informacje o uroczystościach pożegnalnych – Janczak i Synowie, Żelazków.",
  },
  "/dokumenty": {
    title: "Dokumenty",
    description:
      "Przydatne dokumenty i formularze do pobrania, w tym wnioski o zasiłek pogrzebowy ZUS, KRUS, WBE i MSWiA. Janczak i Synowie – Żelazków.",
  },
  "/kontakt": {
    title: "Kontakt",
    description:
      "Janczak i Synowie, Żelazków – telefon, adres, dojazd i formularz kontaktowy. Pomoc całodobowa.",
  },
};
