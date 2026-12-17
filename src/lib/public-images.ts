/** The 33 original public photographs converted to WebP. Keep CMS reads compatible with legacy paths. */
export const legacyPublicImages: Readonly<Record<string, string>> = {
  "/bottom-dokumenty.png": "/bottom-dokumenty.webp",
  "/bottom-galeria.png": "/bottom-galeria.webp",
  "/bottom-kontakt.png": "/bottom-kontakt.webp",
  "/bottom-nekrologi.png": "/bottom-nekrologi.webp",
  "/bottom-onas.png": "/bottom-onas.webp",
  "/co-zrobic-home.png": "/co-zrobic-home.webp",
  "/dokumenty-home.png": "/dokumenty-home.webp",
  "/galeria-home-tlo.png": "/galeria-home-tlo.webp",
  "/galeria1-home.png": "/galeria1-home.webp",
  "/galeria2-home.png": "/galeria2-home.webp",
  "/galeria3-home.png": "/galeria3-home.webp",
  "/galeria4-home.png": "/galeria4-home.webp",
  "/galeria5-home.png": "/galeria5-home.webp",
  "/galeria6-home.png": "/galeria6-home.webp",
  "/hero-dokumenty.png": "/hero-dokumenty.webp",
  "/hero-galeria.png": "/hero-galeria.webp",
  "/hero-kontakt.png": "/hero-kontakt.webp",
  "/hero-nekrologi.png": "/hero-nekrologi.webp",
  "/hero-onas.png": "/hero-onas.webp",
  "/hero.png": "/hero.webp",
  "/kontakt-home.png": "/kontakt-home.webp",
  "/kwiaciarnia-home.png": "/kwiaciarnia-home.webp",
  "/nekrolog-home.png": "/nekrolog-home.webp",
  "/o-nas-home.png": "/o-nas-home.webp",
  "/onas1.jpg": "/onas1.webp",
  "/onas2.jpg": "/onas2.webp",
  "/onas3.jpg": "/onas3.webp",
  "/qa-home.png": "/qa-home.webp",
  "/uslugi-home.png": "/uslugi-home.webp",
  "/uslugi1-home.png": "/uslugi1-home.webp",
  "/uslugi2-home.png": "/uslugi2-home.webp",
  "/uslugi3-home.png": "/uslugi3-home.webp",
  "/uslugi4-home.png": "/uslugi4-home.webp",
};
const oldByNew = new Map(Object.entries(legacyPublicImages).map(([old, current]) => [current, old]));
export function publicImageUrl(src: string): string {
  return Object.hasOwn(legacyPublicImages, src) ? legacyPublicImages[src] : src;
}
/** SEO overrides are keyed by usage and historical path; the encoding change must not orphan records. */
export function stablePublicImageKey(src: string): string {
  return oldByNew.get(src) ?? src;
}
const imageFields = new Set([
  "imageUrl",
  "backgroundImageUrl",
  "coverUrl",
  "image",
  "twitterImage",
  "logo",
  "favicon",
]);
/** Only normalize known image fields on plain JSON data, not descriptions, redirects or remote URLs. */
export function normalizePublicImages(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizePublicImages);
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      imageFields.has(key) && typeof item === "string" ? publicImageUrl(item) : normalizePublicImages(item),
    ]),
  );
}

/** Descriptions of known original service photographs; never inferred from a service title or remote file. */
const servicePhotoDescriptions: Readonly<Record<string, string>> = {
  "/uslugi1-home.webp": "Drewniana trumna z kompozycją z jasnych kwiatów",
  "/uslugi2-home.webp": "Czarny karawan na tle zieleni",
  "/uslugi3-home.webp": "Urna z ornamentem w otoczeniu świec i jasnych kwiatów",
  "/uslugi4-home.webp": "Kompozycja z białych kwiatów i zielonych liści",
  "/uslugi-home.webp": "Jasne tło z delikatnym motywem roślinnym",
};
export function knownServicePhotoAlt(src: string): string {
  const key = publicImageUrl(src);
  return Object.hasOwn(servicePhotoDescriptions, key) ? servicePhotoDescriptions[key] : "";
}
