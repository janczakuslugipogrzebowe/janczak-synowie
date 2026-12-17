import { knownServicePhotoAlt, publicImageUrl } from "../public-images.ts";
import type { PageSeo, SeoSettings } from "./schema";
import type { PageFallback } from "./registry-types";
export function resolveMetadata(
  global: SeoSettings,
  path: string,
  fallback: PageFallback,
  local: PageSeo | undefined,
  domain: string,
  production: boolean,
) {
  const raw =
    local?.title || (path === "/" ? global.title : fallback.title) || fallback.title || global.title;
  const title = raw.toLowerCase().includes(global.siteName.toLowerCase())
    ? raw
    : (global.titleTemplate || "%s | %brand%").replace("%s", raw).replace("%brand%", global.siteName);
  const description = local?.description || fallback.description || global.description;
  const ogTitle = local?.ogTitle || title,
    ogDescription = local?.ogDescription || description;
  const legacyImage =
    path.startsWith("/nekrologi/") && fallback.image?.endsWith("/social-image")
      ? `${path}/opengraph-image`
      : null;
  const currentImage = (value: string | undefined) =>
    legacyImage && (value === legacyImage || value === domain + legacyImage) ? fallback.image : value;
  const defaultImage = "/hero.webp";
  const image = publicImageUrl(currentImage(local?.image) || fallback.image || global.image || defaultImage);
  const inheritedAlt = local?.image
    ? local.imageAlt
    : fallback.image
      ? fallback.imageAlt || ""
      : global.image
        ? global.imageAlt
        : "";
  const imageAlt =
    inheritedAlt ||
    knownServicePhotoAlt(image) ||
    (image === defaultImage ? "Widok budynku firmy Janczak i Synowie" : "");
  const canonical = `${domain}${local?.canonicalPath || path}`;
  const allowed = fallback.eligible !== false && (local?.index ?? fallback.index ?? true);
  const index = production && global.enabled && allowed;
  const follow = local?.follow !== false;
  return {
    title,
    description,
    ogTitle,
    ogDescription,
    image,
    imageAlt,
    canonical,
    allowed,
    index,
    follow,
    twitterTitle: local?.twitterTitle || ogTitle,
    twitterDescription: local?.twitterDescription || ogDescription,
    twitterImage: publicImageUrl(currentImage(local?.twitterImage) || image),
  };
}
