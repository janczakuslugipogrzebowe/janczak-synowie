import { createHash } from "node:crypto";
import { looksLikeSoft404 } from "./resource-audit.ts";
import { sameUrl, auditImageSource } from "./audit-utils.ts";
import type { AuditedPage, AuditCheck, AuditStatus } from "./audit-types";
type Expected = {
  title: string;
  description: string;
  canonical: string;
  index: boolean;
  follow: boolean;
  ogTitle: string;
  ogDescription: string;
  image: string;
  imageAlt?: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
};
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (m, k: string) => {
    if (k[0] === "#") {
      const n = k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return (
      ({ amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " } as Record<string, string>)[
        k.toLowerCase()
      ] ?? m
    );
  });
const attributes = (tag: string) => {
  const a: Record<string, string> = {};
  for (const m of tag
    .replace(/^<[^\s>]+/, "")
    .matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
    a[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return a;
};
const tags = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`<${name}\\b(?:"[^"]*"|'[^']*'|[^'">])*>`, "gi"))].map((m) =>
    attributes(m[0]),
  );
const plain = (s: string) =>
  decode(s.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
const absolute = (s: string, origin: string) => {
  try {
    return new URL(s, origin).href;
  } catch {
    return "";
  }
};
/** Extract a balanced HTML element (also works in Next's streamed hidden segments). */
function elementBody(doc: string, open: RegExp): string | null {
  const match = open.exec(doc);
  if (!match) return null;
  const tag = match[1];
  const start = match.index + match[0].length;
  const tokens = new RegExp(`<(/?)${tag}\\b(?:(?:"[^"]*"|'[^']*')|[^'">])*>`, "gi");
  tokens.lastIndex = start;
  let depth = 1;
  for (let token = tokens.exec(doc); token; token = tokens.exec(doc)) {
    if (token[1]) {
      if (--depth === 0) return doc.slice(start, token.index);
    } else if (!token[0].endsWith("/>")) depth++;
  }
  return null;
}
function primaryContent(doc: string) {
  const marked = elementBody(doc, /<(article|div|section)\b[^>]*\bdata-seo-main-content=["']true["'][^>]*>/i);
  const main = elementBody(doc, /<(main)\b[^>]*>/i);
  return { body: marked ?? main, marked: marked !== null };
}
export function inspectHtml(
  path: string,
  html: string,
  status: number,
  headers: { robots: string; type: string },
  expected: Expected,
  origin: string,
  domain: string,
): AuditedPage {
  const checks: AuditCheck[] = [];
  const add = (
    id: string,
    group: string,
    state: AuditStatus,
    label: string,
    detail: string,
    imageKey?: string,
  ) => checks.push({ id: `${path}:${id}`, group, status: state, label, detail, path, imageKey });
  const result: AuditedPage = {
    path,
    status,
    title: "",
    description: "",
    canonical: "",
    index: null,
    links: [],
    checks,
    images: [],
    imageUses: [],
  };
  add(
    "http",
    "Dostępność",
    status === 200 ? "ok" : "error",
    `HTTP ${status}`,
    status === 200 ? "Strona odpowiada poprawnie." : "Adres publiczny nie zwraca HTTP 200.",
  );
  if (status !== 200) return result;
  if (!headers.type.includes("html")) {
    add("type", "Dostępność", "error", "Nieprawidłowy typ odpowiedzi", headers.type || "Brak Content-Type");
    return result;
  }
  if (looksLikeSoft404(html)) {
    result.soft404 = true;
    add(
      "soft404",
      "Dostępność",
      "error",
      "Soft 404",
      "HTTP 200, ale odpowiedź zawiera stronę błędu lub granicę Next.js not-found.",
    );
    return result;
  }
  const scripts = [
    ...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  const doc = html
    .replace(/<!--[^]*?-->/g, "")
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const meta = tags(doc, "meta"),
    links = tags(doc, "link");
  const field = (key: string) =>
    meta.find((t) => (t.name ?? t.property ?? "").toLowerCase() === key)?.content ?? "";
  const titles = [...doc.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => plain(m[1]));
  result.title = titles[0] ?? "";
  result.description = field("description");
  add(
    "title",
    "Metadane",
    !result.title || titles.length !== 1
      ? "error"
      : result.title !== expected.title
        ? "warning"
        : result.title.length > 70
          ? "warning"
          : "ok",
    "Meta title",
    !result.title
      ? "Brak tytułu."
      : titles.length !== 1
        ? `Liczba tytułów: ${titles.length}`
        : result.title !== expected.title
          ? `HTML: ${result.title} | konfiguracja: ${expected.title}`
          : `${result.title} · ${result.title.length} znaków (wskazówka redakcyjna)`,
  );
  add(
    "desc",
    "Metadane",
    !result.description.trim()
      ? "warning"
      : result.description !== expected.description || result.description.length > 180
        ? "warning"
        : "ok",
    "Meta description",
    !result.description.trim()
      ? "Brak opisu."
      : result.description !== expected.description
        ? `HTML: ${result.description} · Oczekiwany: ${expected.description}`
        : `${result.description} · ${result.description.length} znaków (wskazówka redakcyjna)`,
  );
  const canonicals = links.filter((l) => l.rel?.toLowerCase().split(/\s+/).includes("canonical"));
  result.canonical = canonicals[0]?.href ?? "";
  add(
    "canonical",
    "Indeksowanie",
    canonicals.length === 1 && sameUrl(result.canonical, expected.canonical) ? "ok" : "error",
    "Canonical",
    `HTML: ${result.canonical || "brak"} · Oczekiwany: ${expected.canonical} · Liczba tagów: ${canonicals.length}`,
  );
  const robots = [
    ...meta
      .filter((t) => ["robots", "googlebot"].includes(t.name?.toLowerCase()))
      .map((t) => t.content ?? ""),
    headers.robots,
  ].join(",");
  result.index = !/\b(noindex|none)\b/i.test(robots);
  const follows = !/\b(nofollow|none)\b/i.test(robots);
  add(
    "robots",
    "Indeksowanie",
    result.index !== expected.index ? "error" : "ok",
    "Dyrektywy robots",
    `${robots || "Domyślne index, follow"} · ${result.index ? "dozwolone" : "wyłączone"}`,
  );
  add(
    "follow",
    "Indeksowanie",
    follows === expected.follow || !expected.index ? "ok" : "warning",
    "Follow / nofollow",
    follows ? "follow" : "nofollow",
  );
  const descriptions = meta.filter((t) => t.name?.toLowerCase() === "description");
  if (descriptions.length > 1)
    add(
      "desc-duplicate",
      "Metadane",
      "error",
      "Wiele meta description",
      `Liczba tagów: ${descriptions.length}`,
    );
  const lang = tags(doc, "html")[0]?.lang ?? "";
  add(
    "lang",
    "Treść",
    /^pl(?:-|$)/i.test(lang) ? "ok" : "warning",
    "Język dokumentu",
    lang || "Brak atrybutu lang.",
  );
  const viewport = field("viewport");
  add(
    "viewport",
    "Dostępność",
    /width\s*=\s*device-width/i.test(viewport) ? "ok" : "warning",
    "Viewport mobilny",
    viewport || "Brak meta viewport.",
  );
  const primary = primaryContent(doc);
  const body = primary.body ?? "";
  // Navigation/footer headings must not influence the primary page's hierarchy.
  const content = body
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "");
  const dynamic = /^\/(oferta|galeria|nekrologi)\/[^/]+$/.test(path);
  const unresolved = dynamic && !primary.marked;
  const h1 = [...content.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => plain(m[1]));
  add(
    "h1",
    "Treść",
    unresolved ? "skip" : h1.length === 1 && h1[0] ? "ok" : "warning",
    "Główny nagłówek H1",
    `${h1.length} nagłówków: ${h1.join(" / ") || "brak"}`,
  );
  const headings = [...content.matchAll(/<h([1-6])\b[^>]*>/gi)].map((m) => Number(m[1]));
  add(
    "hierarchy",
    "Treść",
    unresolved
      ? "skip"
      : !headings.length
        ? "warning"
        : headings[0] !== 1 || headings.some((h, i) => i > 0 && h > headings[i - 1] + 1)
          ? "warning"
          : "ok",
    "Hierarchia nagłówków",
    headings
      .map((h) => `H${h}`)
      .join(" → ")
      .slice(0, 350) || "Brak nagłówków",
  );
  const text = plain(content);
  const words = text.split(/\s+/).filter(Boolean).length;
  add(
    "content",
    "Treść",
    unresolved ? "skip" : !words ? "warning" : "ok",
    "Treść główna",
    unresolved
      ? "Brak znacznika rozwiązanej treści dynamicznej w odpowiedzi; nie można ocenić bez renderowania DOM."
      : primary.body !== null
        ? `${words} słów w ${primary.marked ? "treści dostarczonej przez serwer (także streaming)" : "elemencie main"}; nie jest to ocena jakości tekstu.`
        : "Brak elementu main w odpowiedzi.",
  );
  if (!unresolved && words >= 20)
    result.contentFingerprint = createHash("sha256").update(text.toLocaleLowerCase("pl")).digest("hex");
  const placeholder = text.match(/\b(lorem ipsum|nowe zdjęcie w galerii|test[23])\b/i);
  if (placeholder && !unresolved)
    add(
      "placeholder",
      "Treść",
      "warning",
      "Możliwe dane demonstracyjne",
      `Znaleziono: „${text.slice(Math.max(0, (placeholder.index ?? 0) - 35), (placeholder.index ?? 0) + placeholder[0].length + 35)}” – sprawdź ręcznie.`,
    );
  for (const [key, value] of [
    ["og:title", expected.ogTitle],
    ["og:description", expected.ogDescription],
    ["og:image", expected.image],
    ["og:url", expected.canonical],
    ["twitter:card", ""],
    ["twitter:title", expected.twitterTitle],
    ["twitter:description", expected.twitterDescription],
    ["twitter:image", expected.twitterImage],
  ]) {
    const actual = field(key);
    const image = key.endsWith(":image");
    const match =
      !value ||
      (key === "og:url"
        ? sameUrl(actual, value)
        : image
          ? !!absolute(actual, domain) && absolute(actual, domain) === absolute(value, domain)
          : actual === value);
    add(
      key,
      "Udostępnianie",
      !actual ? "warning" : match ? "ok" : "warning",
      key,
      !actual ? "Brak metatagu." : !match ? `HTML: ${actual} · Oczekiwany: ${value}` : actual,
    );
    if (image && actual) result.images.push(auditImageSource(actual, origin, domain, path));
  }
  if (field("og:image"))
    add(
      "og-alt",
      "Udostępnianie",
      field("og:image:alt").trim() ? "ok" : "warning",
      "Opis grafiki Open Graph",
      field("og:image:alt") || "Brak og:image:alt – uzupełnij opis grafiki udostępniania.",
    );
  let invalid = 0;
  const nodes: Record<string, unknown>[] = [];
  const visit = (v: unknown) => {
    if (Array.isArray(v)) {
      v.forEach(visit);
      return;
    }
    if (v && typeof v === "object") {
      const node = v as Record<string, unknown>;
      if (node["@type"]) nodes.push(node);
      if (node["@graph"]) visit(node["@graph"]);
    }
  };
  for (const m of scripts) {
    try {
      const val = JSON.parse(m[1]);
      if (!val || typeof val !== "object") invalid++;
      else visit(val);
    } catch {
      invalid++;
    }
  }
  add(
    "jsonld",
    "Dane strukturalne",
    invalid ? "error" : scripts.length ? "ok" : "warning",
    "JSON-LD",
    `${scripts.length} skryptów, ${invalid} błędów składni. To nie jest pełna walidacja Schema.org.`,
  );
  if (scripts.length && !invalid) {
    const types = (type: string) => nodes.filter((n) => [n["@type"]].flat().includes(type));
    for (const [type, required] of [
      ["WebSite", ["name", "url"]],
      ["LocalBusiness", ["name", "address", "telephone"]],
      ...(path.startsWith("/oferta/")
        ? [
            ["Service", ["name", "provider", "url"]],
            ["BreadcrumbList", ["itemListElement"]],
          ]
        : []),
    ] as [string, string[]][]) {
      const found = types(type);
      const missing = found.length
        ? required.filter((k) => !found.some((n) => n[k] !== undefined && n[k] !== null && n[k] !== ""))
        : required;
      add(
        `schema-${type}`,
        "Dane strukturalne",
        !found.length || missing.length ? "warning" : "ok",
        `Schema · ${type}`,
        !found.length
          ? "Brak obiektu w HTML."
          : missing.length
            ? `Brak danych: ${missing.join(", ")}`
            : "Podstawowe pola obecne; nie jest to pełna walidacja Google.",
      );
    }
  }
  const images = tags(doc, "img");
  let managed = 0,
    unmarked = 0;
  for (const [i, img] of images.entries()) {
    const key = img["data-seo-image"];
    if (key) {
      managed++;
      result.imageUses?.push({ key, alt: img.alt ?? "", decorative: img["data-seo-decorative"] === "true" });
      if (img["data-seo-decorative"] !== "true" && !img.alt?.trim())
        add(`alt-${i}`, "Zdjęcia", "warning", "Brak ALT", img.src ?? key, key);
      if (img["data-seo-decorative"] === "true" && img.alt)
        add(`decorative-${i}`, "Zdjęcia", "error", "Dekoracja ma ALT", key, key);
    } else if (
      img["data-seo-decorative"] === "true" ||
      img["aria-hidden"] === "true" ||
      ["presentation", "none"].includes(img.role ?? "")
    ) {
      if (!Object.hasOwn(img, "alt") || img.alt)
        add(
          `decorative-${i}`,
          "Zdjęcia",
          "warning",
          "Nieprawidłowy ALT dekoracji",
          img.src ?? "Obraz dekoracyjny powinien mieć pusty ALT.",
        );
    } else if (!Object.hasOwn(img, "alt")) {
      unmarked++;
      add(`alt-${i}`, "Zdjęcia", "warning", "Obraz bez atrybutu ALT", img.src ?? "Brak źródła");
    } else {
      unmarked++;
      add(
        `unregistered-${i}`,
        "Zdjęcia",
        "warning",
        "Obraz poza rejestrem ALT",
        `${img.src ?? "Brak źródła"} · ${img.alt?.trim() ? "ALT: " + img.alt : "Pusty ALT bez oznaczenia dekoracji."}`,
      );
    }
    if (!img.src && !img.srcset)
      add(`src-${i}`, "Zdjęcia", "warning", "Obraz bez źródła", key || "Brak src i srcset", key);
    if (img.src) result.images.push(auditImageSource(img.src, origin, domain, path));
  }
  add(
    "images",
    "Zdjęcia",
    "ok",
    "Obrazy w HTML",
    `${images.length} obrazów, ${managed} zarządzanych, ${unmarked} wymagających sprawdzenia rejestru. Puste ALT dekoracji nie są błędem.`,
  );
  result.links = [
    ...new Set(
      tags(doc, "a")
        .map((a) => {
          try {
            const u = new URL(a.href ?? "", origin + path);
            return [origin, domain].includes(u.origin) &&
              a.href &&
              !a.href.startsWith("#") &&
              ["http:", "https:"].includes(u.protocol)
              ? u.pathname
              : "";
          } catch {
            return "";
          }
        })
        .filter(Boolean),
    ),
  ];
  result.externalLinks = [
    ...new Set(
      tags(doc, "a").flatMap((a) => {
        try {
          if (!a.href) return [];
          const url = new URL(a.href, origin + path);
          return ["http:", "https:"].includes(url.protocol) &&
            ![origin, domain].includes(url.origin) &&
            !url.username &&
            !url.password
            ? [url.origin + url.pathname]
            : [];
        } catch {
          return [];
        }
      }),
    ),
  ];
  result.images = [...new Set(result.images.filter(Boolean))];
  return result;
}
