import { normalizePublicImages } from "../public-images.ts";
import { parsePageSeo, type PageSeo } from "../seo/schema.ts";
import {
  OFFER_CATEGORIES,
  OFFER_DEFAULTS,
  parseOfferSection,
  safeOfferImage,
  type OfferCatalog,
  type OfferService,
} from "./schema";

export type OfferCategoryRecord = {
  id: string;
  title: string;
  description: string;
  visible: boolean;
  imageUrl: string;
};
export const SERVICE_BLOCK_KINDS = [
  "text",
  "photo",
  "steps",
  "notice",
  "cards",
  "gallery",
  "catalog",
  "checklist",
  "faq",
  "documents",
  "related",
  "contact",
] as const;
export const SERVICE_BLOCK_ICONS = [
  "heart",
  "file",
  "flower",
  "phone",
  "truck",
  "box",
  "check",
  "clock",
  "location",
  "info",
] as const;
export type ServiceBlockEntry = {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  icon?: (typeof SERVICE_BLOCK_ICONS)[number];
};
export type ServiceBlock = {
  id: string;
  kind: (typeof SERVICE_BLOCK_KINDS)[number];
  title: string;
  text: string;
  imageUrl: string;
  imageAlt: string;
  items: string[];
  entries?: ServiceBlockEntry[];
  enabled?: boolean;
  eyebrow?: string;
  tone?: "ivory" | "sand" | "forest";
  imageSide?: "left" | "right";
  shape?: "arch" | "soft";
  positionX?: number;
  positionY?: number;
  wave?: boolean;
  density?: "normal" | "compact";
};
export type ManagedOfferService = Omit<OfferService, "category"> & {
  categoryId: string;
  seo?: PageSeo;
  imageAlt?: string;
  pageLayout?: "editorial" | "photo" | "information" | "catalog";
  showInMenu?: boolean;
  blocks?: ServiceBlock[];
  relatedIds?: string[];
  albumIds?: string[];
  documentIds?: string[];
  slug?: string;
  slugAliases?: string[];
  heroEyebrow?: string;
  heroImageShape?: "arch" | "soft";
  heroHighlights?: string[];
};
export type ServiceCatalog = {
  categories: OfferCategoryRecord[];
  items: ManagedOfferService[];
  retiredSlugs?: string[];
};
export class ServiceCatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceCatalogValidationError";
  }
}
const categoryIds = [
  "organizacja-uroczystosci",
  "transport-i-logistyka",
  "wyposazenie-i-pochowek",
  "uslugi-dodatkowe",
];
export const slugifyOffer = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52) || "nowa-pozycja";
export function uniqueOfferId(input: string, existing: { id: string }[]): string {
  const base = slugifyOffer(input);
  let id = base,
    count = 2;
  while (existing.some((x) => x.id === id) || id === "kwiaciarnia") id = `${base}-${count++}`;
  return id;
}
export function fromLegacyOffer(legacy: OfferCatalog = OFFER_DEFAULTS.catalog): ServiceCatalog {
  const validated = parseOfferSection("catalog", legacy);
  const descriptions = [
    "Przygotowanie uroczystości oraz oprawa ceremonii pożegnalnej.",
    "Transport zmarłych i organizacja przejazdów związanych z uroczystością.",
    "Wyposażenie ceremonii oraz pomoc w wyborze formy pochówku.",
    "Pozostałe usługi i rozwiązania ustalane indywidualnie z rodziną.",
  ];
  return {
    categories: OFFER_CATEGORIES.map((title, i) => ({
      id: categoryIds[i],
      title,
      description: descriptions[i],
      visible: true,
      imageUrl: "",
    })),
    items: validated.items.map(({ category, ...item }) => ({
      ...item,
      categoryId: categoryIds[OFFER_CATEGORIES.indexOf(category)],
    })),
  };
}
export const DEFAULT_SERVICE_CATALOG = fromLegacyOffer();
const record = (x: unknown, allowed: string[], label: string): Record<string, unknown> => {
  if (!x || typeof x !== "object" || Array.isArray(x))
    throw new ServiceCatalogValidationError(`Nieprawidłowe dane: ${label}.`);
  const r = x as Record<string, unknown>;
  if (Object.keys(r).some((k) => !allowed.includes(k)))
    throw new ServiceCatalogValidationError(`Nieznane pole: ${label}.`);
  return r;
};
const str = (x: unknown, label: string, max: number, required = true, multiline = false) => {
  if (
    typeof x !== "string" ||
    x.length > max ||
    (required && !x.trim()) ||
    (multiline ? /[\u0000-\u0009\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(x)
  )
    throw new ServiceCatalogValidationError(`Nieprawidłowe pole: ${label}.`);
  return x.trim();
};
const idOf = (x: unknown) => {
  const id = str(x, "identyfikator", 70);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id === "kwiaciarnia")
    throw new ServiceCatalogValidationError("Nieprawidłowy identyfikator.");
  return id;
};
const pos = (x: unknown) => {
  if (!Number.isInteger(x) || (x as number) < 0 || (x as number) > 100)
    throw new ServiceCatalogValidationError("Kadrowanie musi być w zakresie 0–100%.");
  return x as number;
};
const image = (x: unknown) => {
  const url = str(x, "obraz", 500, false);
  if (url && !safeOfferImage(url)) throw new ServiceCatalogValidationError("Niedozwolony adres zdjęcia.");
  return url;
};
export function parseServiceCatalog(input: unknown): ServiceCatalog {
  input = normalizePublicImages(input);
  const root = record(input, ["categories", "items", "retiredSlugs"], "katalog");
  if (!Array.isArray(root.categories) || root.categories.length > 12 || !root.categories.length)
    throw new ServiceCatalogValidationError("Katalog musi mieć od 1 do 12 kategorii.");
  if (!Array.isArray(root.items) || root.items.length > 60)
    throw new ServiceCatalogValidationError("Katalog może mieć maksymalnie 60 usług.");
  const categories: OfferCategoryRecord[] = root.categories.map((raw, i) => {
    const c = record(raw, ["id", "title", "description", "visible", "imageUrl"], `kategoria ${i + 1}`);
    if (typeof c.visible !== "boolean")
      throw new ServiceCatalogValidationError("Nieprawidłowa widoczność kategorii.");
    return {
      id: idOf(c.id),
      title: str(c.title, "nazwa kategorii", 100),
      description: str(c.description, "opis kategorii", 700, false, true),
      visible: c.visible,
      imageUrl: image(c.imageUrl),
    };
  });
  if (new Set(categories.map((c) => c.id)).size !== categories.length)
    throw new ServiceCatalogValidationError("Powtarzający się identyfikator kategorii.");
  const ids = new Set(categories.map((c) => c.id));
  const items: ManagedOfferService[] = root.items.map((raw, i) => {
    const a = record(
      raw,
      [
        "id",
        "categoryId",
        "title",
        "lead",
        "details",
        "bullets",
        "note",
        "imageUrl",
        "imagePositionX",
        "imagePositionY",
        "layout",
        "cta",
        "visible",
        "faq",
        "seo",
        "imageAlt",
        "pageLayout",
        "showInMenu",
        "blocks",
        "relatedIds",
        "albumIds",
        "documentIds",
        "slug",
        "slugAliases",
        "heroEyebrow",
        "heroImageShape",
        "heroHighlights",
      ],
      `usługa ${i + 1}`,
    );
    const categoryId = idOf(a.categoryId);
    if (!ids.has(categoryId))
      throw new ServiceCatalogValidationError("Usługa jest przypisana do nieistniejącej kategorii.");
    if (
      typeof a.visible !== "boolean" ||
      !["feature", "compact"].includes(a.layout as string) ||
      !["contact", "documents", "none"].includes(a.cta as string)
    )
      throw new ServiceCatalogValidationError("Nieprawidłowe ustawienia usługi.");
    if (!Array.isArray(a.bullets) || a.bullets.length > 12 || !Array.isArray(a.faq) || a.faq.length > 8)
      throw new ServiceCatalogValidationError("Za dużo punktów lub pytań w usłudze.");
    if (
      a.pageLayout !== undefined &&
      !["editorial", "photo", "information", "catalog"].includes(String(a.pageLayout))
    )
      throw new ServiceCatalogValidationError("Niepoprawny układ strony.");
    if (a.showInMenu !== undefined && typeof a.showInMenu !== "boolean")
      throw new ServiceCatalogValidationError("Niepoprawna widoczność menu.");
    const idsList = (raw: unknown) => {
      if (
        !Array.isArray(raw) ||
        raw.length > 12 ||
        raw.some((x) => typeof x !== "string" || !/^[a-z0-9][a-z0-9-]{0,90}$/.test(x)) ||
        new Set(raw).size !== raw.length
      )
        throw new ServiceCatalogValidationError("Niepoprawne powiązania.");
      return raw as string[];
    };
    let blocks: ServiceBlock[] | undefined;
    if (a.blocks !== undefined) {
      if (!Array.isArray(a.blocks) || a.blocks.length > 10)
        throw new ServiceCatalogValidationError("Maksymalnie 10 dodatkowych sekcji.");
      blocks = a.blocks.map((raw) => {
        const b = record(
          raw,
          [
            "id",
            "kind",
            "title",
            "text",
            "imageUrl",
            "imageAlt",
            "items",
            "entries",
            "enabled",
            "eyebrow",
            "tone",
            "imageSide",
            "shape",
            "positionX",
            "positionY",
            "wave",
            "density",
          ],
          "sekcja",
        );
        if (
          !SERVICE_BLOCK_KINDS.includes(b.kind as ServiceBlock["kind"]) ||
          !Array.isArray(b.items) ||
          b.items.length > 12
        )
          throw new ServiceCatalogValidationError("Niepoprawna sekcja.");
        const choice = <T extends string>(value: unknown, allowed: readonly T[], label: string): T => {
          if (!allowed.includes(value as T))
            throw new ServiceCatalogValidationError("Niepoprawne pole: " + label);
          return value as T;
        };
        const flag = (value: unknown) => {
          if (typeof value !== "boolean")
            throw new ServiceCatalogValidationError("Niepoprawna widoczność lub przejście sekcji.");
          return value;
        };
        let entries: ServiceBlockEntry[] | undefined;
        if (b.entries !== undefined) {
          if (!Array.isArray(b.entries) || b.entries.length > 12)
            throw new ServiceCatalogValidationError("Maksymalnie 12 elementów sekcji.");
          entries = b.entries.map((raw) => {
            const e = record(raw, ["title", "description", "imageUrl", "imageAlt", "icon"], "element sekcji");
            return {
              title: str(e.title, "nazwa elementu", 180, false),
              description: str(e.description, "opis elementu", 1500, false, true),
              imageUrl: image(e.imageUrl),
              imageAlt: str(e.imageAlt, "ALT", 300, false),
              ...(e.icon !== undefined ? { icon: choice(e.icon, SERVICE_BLOCK_ICONS, "ikona") } : {}),
            };
          });
        }
        return {
          id: idOf(b.id),
          kind: b.kind as ServiceBlock["kind"],
          title: str(b.title, "nagłówek sekcji", 180, false),
          text: str(b.text, "tekst sekcji", 4000, false, true),
          imageUrl: image(b.imageUrl),
          imageAlt: str(b.imageAlt, "ALT", 300, false),
          items: b.items.map((v) => str(v, "punkt", 350)),
          ...(entries !== undefined ? { entries } : {}),
          ...(b.enabled !== undefined ? { enabled: flag(b.enabled) } : {}),
          ...(b.eyebrow !== undefined ? { eyebrow: str(b.eyebrow, "nadtytuł", 100, false) } : {}),
          ...(b.tone !== undefined
            ? { tone: choice(b.tone, ["ivory", "sand", "forest"] as const, "tło") }
            : {}),
          ...(b.imageSide !== undefined
            ? { imageSide: choice(b.imageSide, ["left", "right"] as const, "położenie zdjęcia") }
            : {}),
          ...(b.shape !== undefined ? { shape: choice(b.shape, ["arch", "soft"] as const, "kształt") } : {}),
          ...(b.positionX !== undefined ? { positionX: pos(b.positionX) } : {}),
          ...(b.positionY !== undefined ? { positionY: pos(b.positionY) } : {}),
          ...(b.wave !== undefined ? { wave: flag(b.wave) } : {}),
          ...(b.density !== undefined
            ? { density: choice(b.density, ["normal", "compact"] as const, "odstępy") }
            : {}),
        };
      });
      if (new Set(blocks.map((b) => b.id)).size !== blocks.length)
        throw new ServiceCatalogValidationError("Powtórzony identyfikator sekcji.");
    }
    if (a.heroImageShape !== undefined && !["arch", "soft"].includes(String(a.heroImageShape)))
      throw new ServiceCatalogValidationError("Niepoprawny kształt zdjęcia hero.");
    if (a.heroHighlights !== undefined && (!Array.isArray(a.heroHighlights) || a.heroHighlights.length > 3))
      throw new ServiceCatalogValidationError("Maksymalnie 3 wyróżniki hero.");
    let seo: PageSeo | undefined;
    try {
      if (a.seo !== undefined) seo = parsePageSeo(a.seo);
    } catch {
      throw new ServiceCatalogValidationError("Niepoprawne ustawienia SEO usługi.");
    }
    return {
      ...(a.slug !== undefined && a.slug !== "" ? { slug: idOf(a.slug) } : {}),
      ...(a.slugAliases !== undefined
        ? {
            slugAliases:
              Array.isArray(a.slugAliases) && a.slugAliases.length <= 60
                ? [...new Set(a.slugAliases.map(idOf))]
                : (() => {
                    throw new ServiceCatalogValidationError("Za dużo historycznych adresów.");
                  })(),
          }
        : {}),
      ...(seo ? { seo } : {}),
      ...(a.heroEyebrow !== undefined
        ? { heroEyebrow: str(a.heroEyebrow, "nadtytuł hero", 100, false) }
        : {}),
      ...(a.heroImageShape !== undefined ? { heroImageShape: a.heroImageShape as "arch" | "soft" } : {}),
      ...(Array.isArray(a.heroHighlights)
        ? { heroHighlights: a.heroHighlights.map((x) => str(x, "wyróżnik", 120)) }
        : {}),
      ...(blocks ? { blocks } : {}),
      ...(a.relatedIds !== undefined ? { relatedIds: idsList(a.relatedIds) } : {}),
      ...(a.albumIds !== undefined ? { albumIds: idsList(a.albumIds) } : {}),
      ...(a.documentIds !== undefined ? { documentIds: idsList(a.documentIds) } : {}),
      ...(a.imageAlt !== undefined ? { imageAlt: str(a.imageAlt, "ALT", 300, false) } : {}),
      ...(a.pageLayout !== undefined
        ? { pageLayout: a.pageLayout as ManagedOfferService["pageLayout"] }
        : {}),
      ...(a.showInMenu !== undefined ? { showInMenu: a.showInMenu as boolean } : {}),
      id: idOf(a.id),
      categoryId,
      title: str(a.title, "nazwa usługi", 140),
      lead: str(a.lead, "krótki opis", 500),
      details: str(a.details, "opis szczegółowy", 5000, false, true),
      bullets: a.bullets.map((b) => str(b, "punkt usługi", 240)),
      note: str(a.note, "dodatkowa informacja", 500, false, true),
      imageUrl: image(a.imageUrl),
      imagePositionX: pos(a.imagePositionX),
      imagePositionY: pos(a.imagePositionY),
      layout: a.layout as ManagedOfferService["layout"],
      cta: a.cta as ManagedOfferService["cta"],
      visible: a.visible as boolean,
      faq: a.faq.map((faq, j) => {
        const f = record(faq, ["question", "answer"], `pytanie ${j + 1}`);
        return {
          question: str(f.question, "pytanie", 220),
          answer: str(f.answer, "odpowiedź", 1100, true, true),
        };
      }),
    };
  });
  if (new Set(items.map((s) => s.id)).size !== items.length)
    throw new ServiceCatalogValidationError("Powtarzający się identyfikator usługi.");
  if (items.some((s) => ids.has(s.id)))
    throw new ServiceCatalogValidationError("Identyfikatory usług i kategorii muszą być różne.");
  const retiredSlugs = root.retiredSlugs === undefined ? [] : root.retiredSlugs;
  if (!Array.isArray(retiredSlugs) || retiredSlugs.length > 2000)
    throw new ServiceCatalogValidationError("Za dużo historycznych adresów.");
  const retired = [...new Set(retiredSlugs.map(idOf))];
  const used = new Set([...ids, ...retired]);
  for (const item of items) {
    const routes = new Set([item.id, item.slug ?? item.id, ...(item.slugAliases ?? [])]);
    for (const route of routes) {
      if (used.has(route))
        throw new ServiceCatalogValidationError("Adres jest zajęty lub zarezerwowany: " + route);
      used.add(route);
    }
  }
  return { categories, items, ...(retired.length ? { retiredSlugs: retired } : {}) };
}
export function visibleOfferCategories(data: ServiceCatalog) {
  return data.categories.filter(
    (c) => c.visible && data.items.some((s) => s.visible && s.categoryId === c.id),
  );
}

/** One dominant image per category; legacy service photographs remain useful as fallbacks. */
export function categoryCover(category: OfferCategoryRecord, items: ManagedOfferService[]) {
  if (category.imageUrl) return { src: category.imageUrl, x: 50, y: 50 };
  const first = items.find((item) => item.categoryId === category.id && item.visible && item.imageUrl);
  return first
    ? { src: first.imageUrl, x: first.imagePositionX, y: first.imagePositionY }
    : { src: "", x: 50, y: 50 };
}

export const publicServices = (catalog: ServiceCatalog) =>
  visibleOfferCategories(catalog).flatMap((c) =>
    catalog.items.filter((s) => s.visible && s.categoryId === c.id),
  );
export const servicePath = (s: { id: string; slug?: string }) => `/oferta/${s.slug || s.id}`;
export const serviceRoutes = (s: ManagedOfferService) => [
  ...new Set([s.id, s.slug ?? s.id, ...(s.slugAliases ?? [])]),
];
export const resolveService = (catalog: ServiceCatalog, slug: string) =>
  publicServices(catalog).find((s) => serviceRoutes(s).includes(slug));
export function mergePublishedRoutes(next: ServiceCatalog, previous: ServiceCatalog): ServiceCatalog {
  const retired = new Set(previous.retiredSlugs ?? []);
  for (const old of previous.items)
    if (!next.items.some((s) => s.id === old.id)) for (const route of serviceRoutes(old)) retired.add(route);
  const items = next.items.map((s) => {
    const old = previous.items.find((x) => x.id === s.id);
    const history = old ? serviceRoutes(old).filter((x) => x !== s.id && x !== (s.slug || s.id)) : [];
    return { ...s, slugAliases: history };
  });
  return parseServiceCatalog({ ...next, items, retiredSlugs: [...retired] });
}
