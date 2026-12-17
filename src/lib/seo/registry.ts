import "server-only";
import { knownServicePhotoAlt } from "../public-images";
import { getPublishedOfferServices } from "@/lib/offer/services-data";
import { publicServices, servicePath, serviceRoutes } from "@/lib/offer/service-catalog";
import { getPublishedGalleryData } from "@/lib/gallery/data";
import { galleryPhotoAlbum } from "@/lib/gallery/albums";
import { getSeoObituaries } from "@/lib/obituaries/data";
import { getPublishedHomeServices } from "@/lib/home-services/data";
import { getPublishedAboutSection } from "@/lib/about-page/data";
import { getPublishedOfferSection } from "@/lib/offer/data";
import { safeOfferImage } from "@/lib/offer/schema";
import {
  BASE_FALLBACKS,
  imageKey,
  pageKey,
  obituaryImagePath,
  type SeoPage,
  type SeoImageUse,
} from "./registry-types";
import { consistentImageAlts } from "./image-fallback";
import { BASE_PAGES } from "./schema";
export async function getPageRegistry(): Promise<SeoPage[]> {
  const [catalog, gallery, obituaries] = await Promise.all([
    getPublishedOfferServices(),
    getPublishedGalleryData(),
    getSeoObituaries(),
  ]);
  return [
    ...BASE_PAGES.map((path) => ({
      id: pageKey("page", path),
      path,
      label: path === "/" ? "Strona główna" : BASE_FALLBACKS[path].title,
      kind: "page" as const,
      fallback: BASE_FALLBACKS[path],
    })),
    ...publicServices(catalog).map((s) => ({
      id: pageKey("service", s.id),
      path: servicePath(s),
      label: s.title,
      kind: "service" as const,
      legacy: s.seo,
      fallback: {
        title: s.title,
        description: s.lead,
        image: s.imageUrl,
        imageAlt: s.imageAlt,
        index: s.seo?.index === true,
        eligible: s.seo?.index === true,
      },
      aliases: serviceRoutes(s)
        .map((a) => `/oferta/${a}`)
        .filter((a) => a !== servicePath(s)),
    })),
    ...gallery.albums
      .filter((a) => a.published)
      .map((a) => ({
        id: pageKey("album", a.id),
        path: `/galeria/${a.slug}`,
        label: a.title,
        kind: "album" as const,
        fallback: {
          title: a.title,
          description: a.description,
          image: a.coverUrl,
          index: false,
          eligible: gallery.photos.some((p) => p.published && galleryPhotoAlbum(p) === a.id),
        },
      })),
    ...obituaries.map((o) => ({
      id: pageKey("obituary", o.id),
      path: `/nekrologi/${o.slug}`,
      label: `${o.firstName} ${o.lastName}`,
      kind: "obituary" as const,
      updatedAt: o.updatedAt,
      fallback: {
        title: `${o.firstName} ${o.lastName} – nekrolog`,
        description: `Nekrolog: ${o.firstName} ${o.lastName}. Informacje o uroczystości pożegnalnej – Janczak i Synowie.`,
        image: obituaryImagePath(o.slug),
        imageAlt: "Nekrolog – Janczak i Synowie",
        index: o.seoIndex,
        eligible: o.seoIndex,
      },
    })),
  ];
}
export async function getImageRegistry(): Promise<SeoImageUse[]> {
  const [home, history, people, village, florist, catalog, gallery] = await Promise.all([
    getPublishedHomeServices(),
    getPublishedAboutSection("history"),
    getPublishedAboutSection("people"),
    getPublishedAboutSection("village"),
    getPublishedOfferSection("florist"),
    getPublishedOfferServices(),
    getPublishedGalleryData(),
  ]);
  const result = new Map<string, SeoImageUse>();
  const add = (
    source: string,
    src: string | undefined,
    alt: string | undefined,
    label: string,
    paths: string[],
  ) => {
    if (!src) return;
    const key = imageKey(source, src);
    const old = result.get(key);
    result.set(key, {
      key,
      source,
      src,
      alt: old?.alt || alt || "",
      label: old?.label ?? label,
      paths: [...new Set([...(old?.paths ?? []), ...paths])],
    });
  };
  home.services.forEach((s) =>
    add(
      `home-service:${s.offerTarget || s.title}`,
      s.imageUrl,
      s.imageAlt ?? s.title,
      `Strona główna · ${s.title}`,
      ["/"],
    ),
  );
  add("about:history", history.imageUrl, "Białe lilie i zapalony lampion", "O nas · Historia", ["/o-nas"]);
  add(
    "about:people",
    people.imageUrl,
    "Ilustracyjna fotografia osób w eleganckich strojach",
    "O nas · Ludzie",
    ["/o-nas"],
  );
  add(
    "about:village",
    village.imageUrl,
    "Ilustracja miejscowości Żelazków w świetle zachodzącego słońca",
    "O nas · Żelazków",
    ["/o-nas"],
  );
  add("offer:florist", florist.imageUrl, "Kompozycje kwiatowe z kwiaciarni", "Oferta · Kwiaciarnia", [
    "/oferta",
  ]);
  const services = publicServices(catalog);
  for (const s of services) {
    const path = servicePath(s);
    if (s.imageUrl && safeOfferImage(s.imageUrl))
      add(
        `service-card:${s.id}`,
        s.imageUrl,
        s.imageAlt?.trim() || knownServicePhotoAlt(s.imageUrl),
        `${s.title} · Karta usługi`,
        [
          "/oferta",
          ...services
            .filter((other) => other.id !== s.id && (!other.relatedIds || other.relatedIds.includes(s.id)))
            .map(servicePath),
        ],
      );
    for (const b of s.blocks ?? []) {
      if (b.enabled === false) continue;
      const source = `service-block:${s.id}:${b.id}`;
      if (b.kind === "photo" && b.imageUrl && safeOfferImage(b.imageUrl))
        add(source, b.imageUrl, b.imageAlt, `${s.title} · ${b.title || "Zdjęcie"}`, [path]);
      if (["cards", "catalog", "gallery"].includes(b.kind))
        for (const e of consistentImageAlts(b.entries ?? [])) {
          if (e.imageUrl && safeOfferImage(e.imageUrl))
            add(
              source,
              e.imageUrl,
              e.imageAlt,
              `${s.title} · ${b.title || "Moduł"} · ${e.title || "Zdjęcie"}`,
              [path],
            );
        }
    }
    if (
      !(s.blocks ?? []).some((b) => b.kind === "gallery") ||
      (s.blocks ?? []).some((b) => b.kind === "gallery" && b.enabled !== false)
    )
      for (const a of gallery.albums.filter((a) => a.published && s.albumIds?.includes(a.id)))
        add(`album-cover:${a.id}`, a.coverUrl, "", `Album · ${a.title} (odnośnik z usługi)`, [path]);
  }
  const albums = gallery.albums.filter((a) => a.published);
  for (const p of gallery.photos.filter((p) => p.published)) {
    const album = albums.find((a) => a.id === galleryPhotoAlbum(p));
    if (galleryPhotoAlbum(p) && !album) continue;
    add(
      `gallery-photo:${p.id}`,
      p.imageUrl,
      p.alt,
      `Galeria · ${p.title}`,
      album ? ["/", `/galeria/${album.slug}`] : ["/", "/galeria"],
    );
  }
  return [...result.values()];
}
