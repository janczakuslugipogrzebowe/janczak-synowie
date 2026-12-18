export const DEFAULT_LOGO = {
  mode: "text" as "text" | "image",
  title: "Janczak i Synowie",
  subtitle: "Usługi pogrzebowe",
  font: "display" as "display" | "sans" | "classic",
  weight: 600,
  size: 31,
  spacing: -3.5,
  uppercase: false,
  color: "#f6f1e8",
  accent: "#dfc494",
  subSize: 9,
  gap: 8,
  url: "",
  alt: "Janczak i Synowie",
  width: 210,
  height: 58,
  contain: true,
};
export type LogoSettings = typeof DEFAULT_LOGO;
export function validLogoUrl(value: string) {
  if (!value || value.length > 2048 || /[\\\s<>"]/u.test(value)) return false;
  try {
    const u = new URL(value, "https://logo.invalid");
    if (value.startsWith("/"))
      return (
        !value.startsWith("//") &&
        u.origin === "https://logo.invalid" &&
        /^\/[^?#]+\.(png|webp|svg|jpe?g|avif|gif|ico)$/i.test(u.pathname)
      );
    return /^https:\/\//i.test(value) && u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
function parseLogo(raw: unknown): LogoSettings {
  const fail = (message = "Sprawdź ustawienia logo."): never => {
    throw new SettingsValidationError(message);
  };
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).some((k) => !Object.hasOwn(DEFAULT_LOGO, k))
  )
    return fail();
  const v = { ...DEFAULT_LOGO, ...raw };
  for (const k of Object.keys(DEFAULT_LOGO) as (keyof LogoSettings)[]) {
    if (typeof v[k] !== typeof DEFAULT_LOGO[k]) return fail();
  }
  for (const k of ["title", "subtitle", "alt", "url"] as const) {
    v[k] = v[k].trim();
    if (/[\u0000-\u001f\u007f]/u.test(v[k])) return fail();
  }
  if (!v.title || v.title.length > 60 || v.subtitle.length > 75)
    return fail("Wpisz nazwę logo (do 60 znaków) i skróć podpis do 75 znaków.");
  if (v.alt.length > 120 || (v.mode === "image" && !v.alt))
    return fail("Uzupełnij tekst alternatywny logo (do 120 znaków).");
  if ((v.url || v.mode === "image") && !validLogoUrl(v.url))
    return fail("Podaj adres HTTPS lub lokalną ścieżkę do grafiki, np. /logo.webp.");
  if (
    !["image", "text"].includes(v.mode) ||
    !["display", "sans", "classic"].includes(v.font) ||
    ![400, 500, 600, 700].includes(v.weight) ||
    ![v.color, v.accent].every((c) => /^#[0-9a-f]{6}$/i.test(c))
  )
    return fail();
  for (const [key, min, max] of [
    ["size", 16, 46],
    ["subSize", 8, 16],
    ["gap", 0, 14],
    ["width", 30, 320],
    ["height", 16, 76],
    ["spacing", -5, 12],
  ] as const) {
    const n = v[key];
    if (!Number.isFinite(n) || n < min || n > max || !Number.isInteger(key === "spacing" ? n * 2 : n))
      return fail();
  }
  return v;
}
export type SiteSettings = {
  logo: LogoSettings;
  companyName: string;
  companyDescription: string;
  addressLine: string;
  postalCity: string;
  primaryPhone: string;
  secondaryPhone: string;
  email: string;
  mapsUrl: string;
  mapsEmbedUrl: string;
  availability: string;
  trustSubtitle: string;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  logo: DEFAULT_LOGO,
  companyName: "Janczak i Synowie – Usługi Pogrzebowe",
  companyDescription: "Rodzinna firma pogrzebowa z Żelazkowa",
  addressLine: "Żelazków 119A",
  postalCity: "62-817 Żelazków",
  primaryPhone: "605 043 008",
  secondaryPhone: "62 307 02 76",
  email: "",
  mapsUrl: "",
  mapsEmbedUrl: "",
  availability: "Pomoc całodobowa",
  trustSubtitle: "Tradycja i zaufanie",
};

export class SettingsValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SettingsValidationError";
  }
}

export function normalizePhone(value: string): string {
  const phone = value.replace(/[\s().-]/g, "");
  if (!/^\+?[0-9]{9,15}$/.test(phone)) throw new SettingsValidationError("Nieprawidłowy numer telefonu.");
  // Domestic number; country code can be supplied explicitly.
  return phone.startsWith("+") ? phone : `+48${phone}`;
}

export function isAllowedMapsUrl(value: string): boolean {
  if (!value) return true;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
    const h = u.hostname.toLowerCase();
    return (
      h === "maps.app.goo.gl" ||
      ((h === "www.google.com" ||
        h === "google.com" ||
        h === "maps.google.com" ||
        h === "www.google.pl" ||
        h === "google.pl") &&
        (u.pathname.startsWith("/maps") || u.pathname === "/maps"))
    );
  } catch {
    return false;
  }
}

export function directionsUrl(settings: SiteSettings): string | null {
  return settings.mapsUrl && isAllowedMapsUrl(settings.mapsUrl) ? settings.mapsUrl : null;
}

/** Maps -> Udostępnij -> Umieść mapę. CMS accepts either the iframe src or the entire embed snippet. */
export function normalizeMapsEmbed(value: string): string | null {
  const raw = value.trim();
  if (!raw) return "";
  // Never render arbitrary HTML: extract only the src URL from a Google iframe.
  const iframe = /^<iframe\b[\s\S]*<\/iframe>\s*$/i.test(raw);
  const candidate = iframe ? raw.match(/\bsrc\s*=\s*(["'])(.*?)\1/i)?.[2]?.replace(/&amp;/gi, "&") : raw;
  if (!candidate || candidate.length > 4000) return null;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    if (!["www.google.com", "google.com", "www.google.pl"].includes(url.hostname.toLowerCase())) return null;
    if (url.pathname !== "/maps/embed" || !url.searchParams.has("pb")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function googleMapsEmbedUrl(settings: SiteSettings): string {
  const configured = normalizeMapsEmbed(settings.mapsEmbedUrl || "");
  if (configured) return configured;
  const address = `${settings.addressLine}, ${settings.postalCity}`;
  return `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}

/** Accept older published documents while strictly validating all new writes. */
export function parseSiteSettings(value: unknown): SiteSettings {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SettingsValidationError("Nieprawidłowe dane firmy.");
  const input = value as Record<string, unknown>;
  const allowed = Object.keys(DEFAULT_SITE_SETTINGS);
  if (Object.keys(input).some((key) => !allowed.includes(key)))
    throw new SettingsValidationError("Niedozwolone pole formularza.");
  const merged = { ...DEFAULT_SITE_SETTINGS, ...input } as Record<string, unknown>;
  const result = {} as SiteSettings;
  for (const key of allowed as (keyof SiteSettings)[]) {
    if (key === "logo") {
      result.logo = parseLogo(merged.logo);
      continue;
    }
    const raw = merged[key];
    if (typeof raw !== "string") throw new SettingsValidationError(`Nieprawidłowe pole: ${key}`);
    const v = key === "mapsEmbedUrl" ? (normalizeMapsEmbed(raw) ?? raw.trim()) : raw.trim();
    const optional = key === "email" || key === "mapsUrl" || key === "mapsEmbedUrl";
    if (
      (!optional && !v) ||
      v.length >
        (key === "mapsEmbedUrl"
          ? 4000
          : key === "mapsUrl"
            ? 1800
            : key === "companyDescription"
              ? 240
              : 120) ||
      /[\u0000-\u001F\u007F]/u.test(v)
    )
      throw new SettingsValidationError(`Niepoprawna wartość: ${key}`);
    result[key] = v;
  }
  normalizePhone(result.primaryPhone);
  normalizePhone(result.secondaryPhone);
  if (result.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email))
    throw new SettingsValidationError("Nieprawidłowy adres e-mail.");
  if (!isAllowedMapsUrl(result.mapsUrl))
    throw new SettingsValidationError(
      "Wklej prawidłowy link Google Maps (maps.app.goo.gl lub google.com/maps).",
    );
  if (normalizeMapsEmbed(result.mapsEmbedUrl) === null)
    throw new SettingsValidationError(
      "Podaj kod iframe z Google Maps lub jego prawidłowy adres src (Udostępnij → Umieść mapę).",
    );
  return result;
}
