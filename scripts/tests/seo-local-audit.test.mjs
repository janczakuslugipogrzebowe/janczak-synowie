import test from "node:test";
import assert from "node:assert/strict";
import { publicIp, validExternal, probeExternal } from "../seo/public-link.mjs";
import {
  localPageUrl,
  candidateUrls,
  evaluateImages,
  metricStatus,
  thresholds,
} from "../seo/local-checks.mjs";
import { makeVocabulary, validateSchemas } from "../seo/schema-check.mjs";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
test("local runner cannot target non-loopback, admin paths or a protocol-relative address", () => {
  assert.equal(localPageUrl("http://localhost:3000", "/oferta/x"), "http://localhost:3000/oferta/x");
  for (const p of ["/admin", "/api/x", "//evil.com", "/_next/x", "/../admin", "/x?y=1"])
    assert.throws(() => localPageUrl("http://localhost:3000", p));
  assert.throws(() => localPageUrl("https://evil.com", "/"));
});
test("public link checker blocks private, special and IPv4 mapped addresses", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.1.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "172.31.0.1",
    "0.0.0.0",
    "224.1.2.3",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
    "2002::1",
  ])
    assert.equal(publicIp(ip), false, ip);
  assert.equal(publicIp("8.8.8.8"), true);
  assert.equal(publicIp("2606:4700:4700::1111"), true);
  assert.equal(validExternal(new URL("https://127.0.0.1/")), false);
  assert.equal(validExternal(new URL("https://example.com:444/")), false);
});
test("external link status reflects response and redirects are revalidated", async () => {
  const r = (s) => async () => ({ status: s });
  assert.equal((await probeExternal("https://example.com/", r(200))).status, "ok");
  assert.equal((await probeExternal("https://example.com/", r(404))).status, "error");
  assert.equal((await probeExternal("https://example.com/", r(403))).status, "skip");
  assert.equal(
    (
      await probeExternal("https://example.com/", async () => ({
        status: 302,
        location: "http://127.0.0.1/",
      }))
    ).status,
    "skip",
  );
  assert.equal(
    (await probeExternal("https://example.com/", async () => ({ status: 302, location: "/" }))).status,
    "error",
  );
  assert.equal(
    (
      await probeExternal("https://example.com/", async (u) =>
        u.pathname === "/" ? { status: 301, location: "/x" } : { status: 200 },
      )
    ).status,
    "warning",
  );
});
test("responsive image checks distinguish real loading errors and unmeasured lazy images", () => {
  const img = {
    width: 400,
    height: 300,
    dpr: 2,
    src: "/x.png",
    currentSrc: "/x.png",
    srcset: "/x.png 400w, /xx.png 800w",
    sizes: "100vw",
    complete: false,
    naturalWidth: 0,
    loading: "lazy",
    alt: "",
    topBeforeScroll: 2000,
    viewportHeight: 844,
  };
  assert.ok(candidateUrls(img.srcset).every((x) => x.valid));
  assert.equal(candidateUrls("/x.png 0w")[0].valid, false);
  assert.equal(
    evaluateImages([img], [], "/", "mobile", false).find((x) => x.id.endsWith(":load-0")).status,
    "skip",
  );
  assert.equal(
    evaluateImages([img], [], "/", "mobile", true).find((x) => x.id.endsWith(":load-0")).status,
    "error",
  );
  assert.ok(
    evaluateImages(
      [{ ...img, complete: true, naturalWidth: 1600, selectedWidth: 2400 }],
      [{ isImage: true, bytes: 700000, url: "/x.png" }],
      "/",
      "mobile",
    ).some((c) => c.label === "Za duży wariant obrazu"),
  );
});
test("schema vocabulary and nested validation identify unknown terms and malformed breadcrumbs", () => {
  const vocab = makeVocabulary({
    "@graph": [
      { "@id": "schema:Thing", "@type": "rdfs:Class" },
      { "@id": "schema:LocalBusiness", "@type": "rdfs:Class", "rdfs:subClassOf": { "@id": "schema:Thing" } },
      { "@id": "schema:name", "@type": "rdf:Property", "schema:domainIncludes": { "@id": "schema:Thing" } },
    ],
  });
  const c = validateSchemas(
    [
      JSON.stringify({
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: "Test",
        typo: "bad",
      }),
    ],
    vocab,
    "/",
    "https://example.com/",
  );
  assert.ok(c.some((x) => x.label === "Właściwość poza słownikiem Schema.org"));
  assert.ok(c.some((x) => x.label === "LocalBusiness – wymagane pole Google"));
  assert.ok(!c.some((x) => x.label === "Niestandardowe zastosowanie właściwości"));
  assert.ok(validateSchemas(["{"], vocab, "/", "https://example.com/").some((x) => x.status === "error"));
  assert.ok(
    validateSchemas(
      [JSON.stringify({ "@type": "BreadcrumbList", itemListElement: [{ position: 2, name: "A" }] })],
      vocab,
      "/",
      "https://example.com/",
    ).some((x) => x.label.includes("BreadcrumbList")),
  );
});
test("CWV thresholds do not turn missing data into a pass", () => {
  assert.equal(metricStatus(null, thresholds.lcp), "skip");
  assert.equal(metricStatus(2500, thresholds.lcp), "ok");
  assert.equal(metricStatus(2501, thresholds.lcp), "warning");
});
test("local endpoint is authorized and explicitly blocked on Vercel; dashboard integrates checks", () => {
  const route = read("src/app/api/admin/seo/local-audit/route.ts"),
    server = read("src/lib/seo/local-audit-server.ts"),
    ui = read("src/components/admin/seo/health.tsx");
  assert.match(route, /getAdminUid/);
  assert.match(route, /isSameOrigin/);
  assert.match(route, /getPageRegistry/);
  assert.match(server, /process\.env\.VERCEL/);
  assert.match(server, /SEO_LOCAL_AUDIT/);
  assert.match(server, /shell:\s*false/);
  assert.match(ui, /coverageGroups/);
  assert.match(ui, /Pełny audyt lokalny/);
  assert.match(ui, /mode:\s*"browser"/);
  assert.match(ui, /mode:\s*"lighthouse"/);
});
