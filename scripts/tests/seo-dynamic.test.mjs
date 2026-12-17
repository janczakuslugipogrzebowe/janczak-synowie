import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_SEO, parseSeo, emptySeo, parsePageSeo } from "../../src/lib/seo/schema.ts";
const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
test("safe global defaults and validated settings", () => {
  assert.equal(parseSeo(DEFAULT_SEO).enabled, false);
  assert.throws(() => parseSeo({ ...DEFAULT_SEO, latitude: "90", longitude: "181" }));
  assert.throws(() => parseSeo({ ...DEFAULT_SEO, pages: { "/admin": emptySeo() } }));
  assert.throws(() => parsePageSeo({ ...emptySeo(), image: "https://evil.example/x.png" }));
  assert.equal(parseSeo({ ...DEFAULT_SEO, pages: { "/oferta": emptySeo() } }).pages["/oferta"].index, true);
});
test("published category and service visibility controls routes and preserves legacy input", async () => {
  const dir = mkdtempSync(join(tmpdir(), "seo-catalog-"));
  try {
    const file = join(dir, "catalog.ts");
    const schema = new URL("../../src/lib/offer/schema.ts", import.meta.url).href,
      seo = new URL("../../src/lib/seo/schema.ts", import.meta.url).href;
    writeFileSync(
      file,
      read("src/lib/offer/service-catalog.ts")
        .replace(
          'from "../public-images.ts"',
          `from "${new URL("../../src/lib/public-images.ts", import.meta.url).href}"`,
        )
        .replace('from "./schema"', `from "${schema}"`)
        .replace('from "../seo/schema.ts"', `from "${seo}"`),
    );
    const {
      DEFAULT_SERVICE_CATALOG,
      parseServiceCatalog,
      publicServices,
      servicePath,
      mergePublishedRoutes,
      resolveService,
    } = await import(pathToFileURL(file).href);
    const catalog = structuredClone(DEFAULT_SERVICE_CATALOG);
    const first = catalog.items[0];
    assert.ok(publicServices(catalog).some((s) => s.id === first.id));
    assert.equal(servicePath(first), `/oferta/${first.id}`);
    first.visible = false;
    assert.ok(!publicServices(parseServiceCatalog(catalog)).some((s) => s.id === first.id));
    first.visible = true;
    first.seo = { ...emptySeo(), index: false };
    assert.equal(parseServiceCatalog(catalog).items[0].seo.index, false);
    catalog.categories.find((c) => c.id === first.categoryId).visible = false;
    assert.ok(!publicServices(catalog).some((s) => s.id === first.id));
    catalog.items = [];
    assert.equal(publicServices(parseServiceCatalog(catalog)).length, 0);
    const original = structuredClone(DEFAULT_SERVICE_CATALOG);
    const changed = structuredClone(original);
    changed.items[0].slug = "nowy-adres";
    const published = mergePublishedRoutes(changed, original);
    assert.equal(servicePath(resolveService(published, original.items[0].id)), "/oferta/nowy-adres");
    const next = structuredClone(published);
    next.items[0].slug = "jeszcze-nowszy-adres";
    const second = mergePublishedRoutes(next, published);
    assert.equal(servicePath(resolveService(second, "nowy-adres")), "/oferta/jeszcze-nowszy-adres");
    const deleted = mergePublishedRoutes({ ...second, items: second.items.slice(1) }, second);
    assert.equal(resolveService(deleted, "nowy-adres"), undefined);
    assert.ok(deleted.retiredSlugs.includes("nowy-adres"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("public pages, nav, sitemap and editor share service catalog", () => {
  const page = read("src/app/(site)/oferta/[slug]/page.tsx"),
    sitemap = read("src/app/sitemap.ts"),
    layout = read("src/app/(site)/layout.tsx"),
    editor = read("src/components/admin/offer-service-editor.tsx");
  assert.match(page, /publicServices/);
  assert.match(page, /notFound\(/);
  assert.match(page, /item\.seo\?\.index\s*===\s*true/);
  assert.match(sitemap, /getPageRegistry/);
  assert.match(read("src/lib/seo/registry.ts"), /publicServices/);
  assert.match(layout, /publicServices/);
  assert.match(editor, /ServicePageContent/);
  assert.match(editor, /\/api\/admin\/services/);
});
test("SEO publish guarded by session, origin, revision; drafts do not revalidate", () => {
  const api = read("src/app/api/admin/seo/route.ts");
  assert.match(api, /isSameOrigin/);
  assert.match(api, /getAdminUid/);
  assert.match(api, /if-match/);
  assert.match(api, /if\s*\(publish\)\s*\{\s*revalidateTag/);
  assert.match(read("src/lib/seo/data.ts"), /runTransaction/);
});

test("new module types, structured entries, validation and ten safe demo examples", async () => {
  const dir = mkdtempSync(join(tmpdir(), "offer-v2-"));
  try {
    const file = join(dir, "catalog.ts"),
      demoFile = join(dir, "demo.ts");
    const schema = new URL("../../src/lib/offer/schema.ts", import.meta.url).href,
      seo = new URL("../../src/lib/seo/schema.ts", import.meta.url).href;
    writeFileSync(
      file,
      read("src/lib/offer/service-catalog.ts")
        .replace(
          'from "../public-images.ts"',
          `from "${new URL("../../src/lib/public-images.ts", import.meta.url).href}"`,
        )
        .replace('from "./schema"', `from "${schema}"`)
        .replace('from "../seo/schema.ts"', `from "${seo}"`),
    );
    writeFileSync(demoFile, read("src/lib/offer/service-demo.ts"));
    const { DEFAULT_SERVICE_CATALOG, parseServiceCatalog, SERVICE_BLOCK_KINDS, publicServices } =
      await import(pathToFileURL(file).href);
    const { enrichDemoCatalog, demoForService } = await import(pathToFileURL(demoFile).href);
    const original = structuredClone(DEFAULT_SERVICE_CATALOG),
      rich = enrichDemoCatalog(original, original);
    assert.equal(rich.items.length, 10);
    assert.equal(SERVICE_BLOCK_KINDS.length, 12);
    for (const item of rich.items) {
      assert.ok(item.blocks.length >= 5);
      assert.ok(item.heroHighlights.length === 3);
      assert.ok(item.blocks.some((b) => b.kind === "faq"));
      assert.notEqual(item.seo?.index, true);
    }
    assert.deepEqual(parseServiceCatalog(rich), rich);
    assert.ok(original.items.every((x) => x.blocks === undefined));
    const modified = structuredClone(original);
    modified.items[0].details = "Treść klientki";
    modified.items[1].blocks = [];
    modified.items[2].seo = { ...emptySeo(), index: true };
    modified.items[3].visible = false;
    const safe = enrichDemoCatalog(modified, original);
    assert.equal(safe.items[0].details, "Treść klientki");
    assert.equal(safe.items[0].blocks, undefined);
    assert.deepEqual(safe.items[1].blocks, []);
    assert.equal(safe.items[2].blocks, undefined);
    assert.ok(!publicServices(safe).some((s) => s.id === modified.items[3].id));
    assert.equal(demoForService({ ...original.items[0], id: "nowa" }), null);
    for (const patch of [
      { tone: "unknown" },
      { imageUrl: "https://example.com/unsafe.png" },
      { entries: [{ title: "x", description: "y", imageUrl: "", imageAlt: "", icon: "unknown" }] },
      { positionX: 101 },
      { enabled: "true" },
    ]) {
      const bad = structuredClone(rich);
      Object.assign(bad.items[0].blocks[0], patch);
      assert.throws(() => parseServiceCatalog(bad));
    }
    const custom = structuredClone(original);
    custom.items[0].blocks = SERVICE_BLOCK_KINDS.slice(0, 10).map((kind, i) => ({
      id: `test-${i}`,
      kind,
      title: "Test",
      text: "Opis",
      imageUrl: "",
      imageAlt: "",
      items: [],
      entries: [],
      enabled: false,
      tone: "sand",
      density: "compact",
      wave: true,
    }));
    assert.deepEqual(parseServiceCatalog(custom), custom);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("one shared service template uses actual offer CTA and bounded photos", () => {
  const page = read("src/app/(site)/oferta/[slug]/page.tsx"),
    renderer = read("src/components/offer/service-page.tsx"),
    hero = read("src/components/offer/service-hero.tsx"),
    visuals = read("src/components/offer/service-visuals.tsx"),
    header = read("src/components/site-header.tsx");
  assert.match(page, /getPublishedSubpageBlock\(\s*["']oferta["']\s*,\s*["']bottom["']\s*\)/);
  assert.match(renderer, /<SubpageBottomCta\s+data=\{bottom\}\s+settings=\{settings\}/);
  assert.doesNotMatch(renderer, /item\.pageLayout/);
  assert.match(renderer, /b\.enabled\s*===\s*false/);
  assert.match(hero, /object-cover/);
  assert.match(hero, /data-seo-decorative="true"/);
  assert.match(hero, /<Image\s+src=/);
  assert.match(hero, /fetchPriority=\{/);
  assert.doesNotMatch(hero, /image\s*&&\s*!preview|!image\s*\|\|\s*preview/);
  assert.doesNotMatch(hero, /heroImageShape/);
  assert.match(visuals, /max-h-\[470px\]/);
  assert.match(header, /TbChevronDown/);
  assert.match(header, /onMouseEnter/);
  assert.match(header, /onMouseLeave/);
  assert.match(header, /aria-expanded=\{offerOpen\}/);
  assert.match(header, /aria-controls=["']mobile-offer-menu["']/);
});

test("service editor exposes current hero and module options only", () => {
  const editor = read("src/components/admin/offer-service-editor.tsx"),
    blocks = read("src/components/admin/service-blocks-editor.tsx");
  assert.doesNotMatch(editor, /heroImageShape|Kształt zdjęcia/);
  assert.doesNotMatch(blocks, /Falowane przejście|wave:\s*e\.target\.checked/);
  assert.match(blocks, /Kształt/);
  assert.match(editor, /imagePositionX/);
  assert.match(editor, /imagePositionY/);
});

test("service hero has no highlights strip or editor control", () => {
  const hero = read("src/components/offer/service-hero.tsx"),
    editor = read("src/components/admin/offer-service-editor.tsx");
  assert.doesNotMatch(hero, /heroHighlights|IconMedallion/);
  assert.doesNotMatch(editor, /heroHighlights|Wyróżniki/);
  assert.match(hero, /object-cover/);
  assert.match(hero, /data-seo-decorative="true"/);
});

import { resolveMetadata } from "../../src/lib/seo/resolve.ts";
import { inspectHtml } from "../../src/lib/seo/html-audit.ts";
import { parseRedirects } from "../../src/lib/seo/redirects.ts";
import { imageKey, pageKey } from "../../src/lib/seo/registry-types.ts";
const domain = "https://www.janczak-synowie.pl";
test("central metadata shares fallback, canonical, social overrides and hard consent gates", () => {
  const g = { ...DEFAULT_SEO, enabled: true, image: "/hero.webp" };
  const f = { title: "Transport", description: "Opis usługi", index: false, eligible: false };
  const value = {
    ...emptySeo(),
    title: "Transport zmarłych",
    ogTitle: "Udostępnij",
    twitterTitle: "X",
    index: true,
  };
  const m = resolveMetadata(g, "/oferta/transport", f, value, domain, true);
  assert.equal(m.index, false);
  assert.equal(m.title, "Transport zmarłych | Janczak i Synowie");
  assert.equal(m.description, f.description);
  assert.equal(m.twitterTitle, "X");
  assert.equal(m.image, "/hero.webp");
  assert.equal(
    resolveMetadata(g, "/oferta/transport", { ...f, eligible: true }, value, domain, true).index,
    true,
  );
  assert.equal(
    resolveMetadata(g, "/oferta/transport", { ...f, eligible: true }, value, domain, false).index,
    false,
  );
  assert.equal(
    resolveMetadata(
      { ...g, enabled: false },
      "/oferta/transport",
      { ...f, eligible: true },
      value,
      domain,
      true,
    ).index,
    false,
  );
  assert.equal(
    resolveMetadata(
      g,
      "/oferta/transport",
      { ...f, eligible: true },
      { ...value, canonicalPath: "/oferta" },
      domain,
      true,
    ).canonical,
    domain + "/oferta",
  );
  assert.throws(() => parsePageSeo({ ...value, canonicalPath: "//evil.test" }));
  assert.throws(() => parsePageSeo({ ...value, follow: "no" }));
});
test("image identity is scoped to actual use and changes when image changes; page identity survives slug changes", () => {
  assert.notEqual(imageKey("card:abc", "/one.png"), imageKey("card:abc", "/two.png"));
  assert.notEqual(imageKey("card:abc", "/one.png"), imageKey("photo:abc", "/one.png"));
  assert.equal(pageKey("service", "id1"), "service:id1");
});
test("manual redirects reject external, admin, duplicate and chained addresses", () => {
  assert.deepEqual(parseRedirects([{ from: "/stare", to: "/oferta", status: 308 }]), [
    { from: "/stare", to: "/oferta", status: 308 },
  ]);
  for (const val of [
    [{ from: "/admin", to: "/oferta", status: 308 }],
    [{ from: "/stare", to: "//evil.test", status: 308 }],
    [
      { from: "/a", to: "/b", status: 308 },
      { from: "/b", to: "/c", status: 308 },
    ],
    [
      { from: "/a", to: "/b", status: 308 },
      { from: "/a", to: "/c", status: 308 },
    ],
  ])
    assert.throws(() => parseRedirects(val));
});
test("HTTP audit reads actual tags and reports missing managed ALT but not decorative backgrounds", () => {
  const m = resolveMetadata(
    { ...DEFAULT_SEO, enabled: true },
    "/oferta",
    { title: "Oferta", description: "Opis" },
    undefined,
    domain,
    true,
  );
  const html = `<html lang="pl"><head><title>${m.title}</title><meta name="description" content="Opis"><link rel="canonical" href="${m.canonical}"><meta name="robots" content="index, follow"><script type="application/ld+json">{"@type":"WebSite"}</script></head><body><main><h1>Oferta</h1><h2>Usługi</h2><img src="/background.png" alt="" data-seo-decorative="true"><img src="/photo.png" alt="" data-seo-image="card|/photo.png"><img src="/decor.png" alt="" data-seo-image="decor|/decor.png" data-seo-decorative="true"><a href="/kontakt">Kontakt</a></main></body></html>`;
  const report = inspectHtml("/oferta", html, 200, { robots: "", type: "text/html" }, m, domain, domain);
  assert.equal(report.title, m.title);
  assert.equal(report.index, true);
  assert.deepEqual(report.links, ["/kontakt"]);
  assert.equal(report.checks.filter((c) => c.label === "Brak ALT").length, 1);
  assert.equal(report.checks.find((c) => c.label === "Brak ALT").imageKey, "card|/photo.png");
  assert.equal(report.checks.find((c) => c.label === "JSON-LD").status, "ok");
  const blocked = inspectHtml(
    "/oferta",
    html,
    200,
    { robots: "noindex", type: "text/html" },
    m,
    domain,
    domain,
  );
  assert.equal(blocked.index, false);
  assert.equal(blocked.checks.find((c) => c.label === "Dyrektywy robots").status, "error");
  assert.equal(
    inspectHtml("/oferta", "", 404, { robots: "", type: "text/html" }, m, domain, domain).checks[0].status,
    "error",
  );
});

import { sameUrl, auditImageSource } from "../../src/lib/seo/audit-utils.ts";
const origin = "http://localhost:3000";
const expected = {
  title: "Strona",
  description: "Opis",
  canonical: domain + "/",
  index: false,
  follow: true,
  ogTitle: "Strona",
  ogDescription: "Opis",
  image: "",
  twitterTitle: "Strona",
  twitterDescription: "Opis",
  twitterImage: "",
};
const check = (report, label) => report.checks.find((c) => c.label === label);
const inspect = (body, canonical = domain, extra = "") =>
  inspectHtml(
    "/",
    `<html lang="pl"><head><title>Strona</title><meta name="description" content="Opis"><meta name="robots" content="noindex, follow"><meta name="viewport" content="width=device-width"><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">${extra}</head><body><main><h1>Strona</h1>${body}</main></body></html>`,
    200,
    { robots: "", type: "text/html" },
    expected,
    origin,
    domain,
  );
test("canonical and OG normalize root slash but not genuinely different addresses", () => {
  assert.equal(sameUrl(domain, domain + "/"), true);
  for (const other of [
    "http://www.janczak-synowie.pl",
    "https://janczak-synowie.pl",
    domain + "/oferta",
    domain + "/?x=1",
    domain + "/#test",
    "/",
  ])
    assert.equal(sameUrl(other, domain), false);
  assert.equal(sameUrl(domain + "/oferta", domain + "/oferta/"), false);
  assert.equal(check(inspect("tekst"), "Canonical").status, "ok");
  assert.equal(check(inspect("tekst"), "og:url").status, "ok");
  assert.equal(check(inspect("tekst", domain + "/oferta"), "Canonical").status, "error");
  assert.equal(
    check(inspect("tekst", domain, '<link rel="canonical" href="' + domain + '/">'), "Canonical").status,
    "error",
  );
});
test("image originals and sharing assets are captured; decorative empty ALT is not flagged", () => {
  const report = inspect(
    '<img src="/_next/image?url=%2Fphoto.png&amp;w=640&amp;q=75" alt="" data-seo-image="card|/photo.png"><img src="/decor.png" alt="" data-seo-image="decor|/decor.png" data-seo-decorative="true">',
    domain,
    '<meta property="og:image" content="' + domain + '/og.png">',
  );
  assert.deepEqual(report.images, ["/og.png", "/photo.png", "/decor.png"]);
  assert.equal(report.checks.filter((c) => c.label === "Brak ALT").length, 1);
  assert.equal(report.imageUses.length, 2);
  assert.equal(check(report, "Opis grafiki Open Graph").status, "warning");
  assert.equal(
    auditImageSource(domain + "/_next/image?url=%2Fphoto.png&w=1280", origin, domain),
    "/photo.png",
  );
  assert.equal(
    auditImageSource("https://outside.example/image.png", origin, domain),
    "https://outside.example/image.png",
  );
});
test("duplicate descriptions and incomplete schema are identified separately from JSON syntax", () => {
  const report = inspect(
    "tekst",
    domain,
    '<meta name="description" content="Drugi"><script type="application/ld+json">{"@type":"LocalBusiness","name":"Firma"}</script>',
  );
  assert.equal(check(report, "Wiele meta description").status, "error");
  assert.equal(check(report, "JSON-LD").status, "ok");
  assert.equal(check(report, "Schema · LocalBusiness").status, "warning");
  assert.equal(check(report, "Schema · WebSite").status, "warning");
  assert.equal(check(report, "Dyrektywy robots").status, "ok");
});

test("homepage ALT identity keeps original CMS target despite resolved service slug", () => {
  assert.match(read("src/app/(site)/page.tsx"), /seoSources=\{services\.services\.map/);
  assert.match(read("src/components/home-services/home-services-section.tsx"), /seoSources\?\.\[index\]/);
});

import { consistentImageAlts } from "../../src/lib/seo/image-fallback.ts";
import { probeResource, allowedResource } from "../../src/lib/seo/resource-audit.ts";
import { obituaryImagePath } from "../../src/lib/seo/registry-types.ts";

test("streamed service content is inspected rather than the empty Suspense shell", () => {
  const path = "/oferta/testowa";
  const header = `<html lang="pl"><head><title>Strona</title><link rel="canonical" href="${domain + path}"><meta name="description" content="Opis"><meta name="robots" content="noindex,follow"></head><body>`;
  const shell =
    '<nav><h2>Menu</h2></nav><main id="main"><!--$?--><template id="B:0"></template><div></div><!--/$--></main>';
  const streamed =
    '<div hidden id="S:0"><article data-seo-main-content="true"><h1>Transport zmarłych</h1><section><h2>Organizacja</h2><p>Pomagamy ustalić szczegóły i odpowiednie dokumenty podczas pierwszej rozmowy z rodziną.</p><article><p>Dodatkowe informacje dla rodziny.</p></article><p>Tekst po wewnętrznym artykule.</p></section></article></div>';
  const run = (body) =>
    inspectHtml(
      path,
      header + body + "</body></html>",
      200,
      { robots: "", type: "text/html" },
      { ...expected, canonical: domain + path },
      origin,
      domain,
    );
  const result = run(shell + streamed);
  assert.equal(check(result, "Treść główna").status, "ok");
  assert.match(check(result, "Treść główna").detail, /streaming/);
  assert.match(check(result, "Treść główna").detail, /^\d+ słów/);
  assert.equal(check(result, "Hierarchia nagłówków").detail, "H1 → H2");
  assert.ok(result.contentFingerprint);
  assert.equal(check(run(shell), "Treść główna").status, "skip");
  assert.equal(
    check(run(shell + '<div hidden><article data-seo-main-content="true"></article></div>'), "Treść główna")
      .status,
    "warning",
  );
});
test("main heading checks exclude navigation and placeholder reports include evidence", () => {
  const report = inspect(
    'To jest test2, sprawdź ten tekst. <a href="https://example.com/foo?secret=test">odnośnik</a>',
  );
  assert.match(check(report, "Możliwe dane demonstracyjne").detail, /test2/);
  assert.deepEqual(report.externalLinks, ["https://example.com/foo"]);
  const soft = inspectHtml(
    "/nie-istnieje",
    "<html><title>Strona niedostępna</title><main></main></html>",
    200,
    { robots: "", type: "text/html" },
    expected,
    origin,
    domain,
  );
  assert.equal(soft.soft404, true);
  assert.equal(check(soft, "Soft 404").status, "error");
});
test("same image in one block inherits one nonempty ALT and does not change source data", () => {
  const items = [
    { imageUrl: "/urn.png", imageAlt: "Urna przy świecach", title: "Urna" },
    { imageUrl: "/urn.png", imageAlt: "", title: "Inny przykład" },
    { imageUrl: "/trumna.png", imageAlt: "Trumna", title: "Trumna" },
  ];
  const out = consistentImageAlts(items);
  assert.equal(out[1].imageAlt, items[0].imageAlt);
  assert.equal(items[1].imageAlt, "");
  assert.equal(out[2].imageAlt, "Trumna");
  assert.match(read("src/lib/seo/registry.ts"), /consistentImageAlts\(b\.entries/);
  assert.match(read("src/components/offer/service-page.tsx"), /consistentImageAlts\(block\.entries/);
});
test("explicit obituary sharing image path is shared by registry, public metadata and preview", () => {
  const path = "/nekrologi/testowy-nekrolog";
  assert.equal(obituaryImagePath("testowy-nekrolog"), path + "/social-image");
  const fallback = {
    title: "Nekrolog",
    description: "Opis",
    image: obituaryImagePath("testowy-nekrolog"),
    imageAlt: "Nekrolog",
    eligible: false,
  };
  const metadata = resolveMetadata(
    DEFAULT_SEO,
    path,
    fallback,
    { ...emptySeo(), image: path + "/opengraph-image", twitterImage: path + "/opengraph-image" },
    domain,
    false,
  );
  assert.equal(metadata.image, fallback.image);
  assert.equal(metadata.twitterImage, fallback.image);
  assert.match(read("src/app/(site)/nekrologi/[slug]/page.tsx"), /obituaryImagePath\(ob\.slug\)/);
  assert.match(read("src/lib/seo/registry.ts"), /obituaryImagePath\(o\.slug\)/);
  assert.match(read("src/components/admin/seo/pages.tsx"), /social-image/);
  const route = read("src/app/(site)/nekrologi/[slug]/social-image/route.ts");
  assert.match(route, /await connection\(\)/);
  assert.match(route, /return Image\(\{ params \}\)/);
});
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=",
  "base64",
);
const resource = (content, type = "image/png", status = 200) =>
  new Response(content, { status, headers: { "content-type": type } });
test("GET checks actual image MIME and PNG signature, and generated PNG completeness", async () => {
  const path = "/nekrologi/testowy/social-image";
  const good = await probeResource(path, "image", origin, async (url, init) => {
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "manual");
    assert.equal(url.pathname, path);
    return resource(png);
  });
  assert.equal(good.status, "ok");
  assert.match(good.detail, /GET HTTP 200/);
  assert.equal(
    (
      await probeResource(path, "image", origin, async () =>
        resource("<html>Nie znaleziono</html>", "text/html"),
      )
    ).status,
    "error",
  );
  assert.equal(
    (await probeResource(path, "image", origin, async () => resource("nie jest obrazem"))).status,
    "error",
  );
  assert.equal(
    (await probeResource(path, "image", origin, async () => resource(png.subarray(0, 20)))).status,
    "error",
  );
  assert.equal((await probeResource("/file.png", "image", origin, async () => resource(png))).status, "ok");
});
test("resource redirects are bounded and revalidated, and link soft 404 does not pass", async () => {
  const redirect = (location) => new Response(null, { status: 308, headers: { location } });
  assert.equal(
    (
      await probeResource("/stary", "link", origin, async (url) =>
        url.pathname === "/stary" ? redirect("/nowy") : resource("OK", "text/plain"),
      )
    ).status,
    "warning",
  );
  assert.equal(
    (await probeResource("/stary", "link", origin, async () => redirect("/stary"))).status,
    "error",
  );
  let calls = 0;
  assert.equal(
    (
      await probeResource("/stary", "link", origin, async () => {
        calls++;
        return redirect("http://127.0.0.1:8080/private");
      })
    ).status,
    "skip",
  );
  assert.equal(calls, 1);
  for (const path of ["/admin", "/api/admin/seo", "/_next/image", "https://evil.example/x", "/x?foo=bar"])
    assert.equal(allowedResource(new URL(path, origin), origin, "link"), false);
  assert.equal(
    (
      await probeResource("/nie-istnieje", "link", origin, async () =>
        resource("<html><title>Strona niedostępna</title></html>", "text/html"),
      )
    ).status,
    "error",
  );
  assert.equal(
    (await probeResource("/brak.pdf", "link", origin, async () => resource("not found", "text/plain", 404)))
      .status,
    "error",
  );
});

test("unknown empty ALT is not silently treated as a decorative background", () => {
  const result = inspect(
    '<img src="/unknown.png" alt=""><img src="/bg.png" alt="" data-seo-decorative="true"><img src="/bad.png" alt="Opis" data-seo-decorative="true">',
  );
  assert.equal(result.checks.filter((c) => c.label === "Obraz poza rejestrem ALT").length, 1);
  assert.match(check(result, "Obraz poza rejestrem ALT").detail, /unknown.png/);
  assert.equal(check(result, "Nieprawidłowy ALT dekoracji").status, "warning");
});

import "./seo-local-audit.test.mjs";

import {
  legacyPublicImages,
  publicImageUrl,
  normalizePublicImages,
  knownServicePhotoAlt,
} from "../../src/lib/public-images.ts";
test("all 33 public WebP paths migrate exactly, preserve user text and external URLs", () => {
  assert.equal(Object.keys(legacyPublicImages).length, 33);
  for (const [old, current] of Object.entries(legacyPublicImages)) {
    assert.equal(publicImageUrl(old), current);
    assert.equal(publicImageUrl(current), current);
    assert.equal(imageKey("service-card:a", old), imageKey("service-card:a", current));
  }
  const original = {
    imageUrl: "/hero.png",
    description: "/hero.png",
    nested: [
      {
        coverUrl: "/galeria1-home.png",
        twitterImage: "https://test.public.blob.vercel-storage.com/hero.png",
      },
    ],
    other: "/unknown.png",
  };
  assert.deepEqual(normalizePublicImages(original), {
    ...original,
    imageUrl: "/hero.webp",
    nested: [{ ...original.nested[0], coverUrl: "/galeria1-home.webp" }],
  });
  assert.equal(original.imageUrl, "/hero.png");
  assert.equal(parsePageSeo({ ...emptySeo(), image: "/hero.png" }).image, "/hero.webp");
  assert.equal(parseSeo({ ...DEFAULT_SEO, image: "/hero.png" }).image, "/hero.webp");
  assert.ok(knownServicePhotoAlt("/uslugi2-home.png"));
  assert.equal(knownServicePhotoAlt("/unknown.png"), "");
});
