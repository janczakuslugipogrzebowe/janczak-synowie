import { readFileSync, existsSync } from "node:fs";
import { check, viewports, localPageUrl, evaluateImages, metricStatus, thresholds } from "./local-checks.mjs";
import { probeExternal } from "./public-link.mjs";
import { makeVocabulary, validateSchemas } from "./schema-check.mjs";
const mode = process.argv[2],
  data = JSON.parse(readFileSync(0, "utf8") || "{}");
const result = (checks, extra = {}) => ({ checks, ...extra });
async function browserAudit() {
  const { origin, path, viewport, expected } = data;
  const url = localPageUrl(origin, path);
  const device = viewports[viewport];
  if (!device) throw new Error("Nieznany viewport.");
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.SEO_CHROMIUM_PATH ? { executablePath: process.env.SEO_CHROMIUM_PATH } : {}),
  });
  const out = [];
  const add = (id, group, status, label, detail, extra) =>
    out.push(check(path, `browser-${viewport}`, id, group, status, label, detail, extra));
  const external = new Set(),
    failures = [],
    errors = [],
    badResponses = [],
    imageResponses = new Map();
  try {
    const { width, height, ...deviceOptions } = device;
    const context = await browser.newContext({
      viewport: { width, height },
      ...deviceOptions,
      serviceWorkers: "block",
    });
    // No authenticated cookies; do not make requests to third parties or administrative endpoints.
    await context.route("**/*", async (route) => {
      const r = route.request();
      const u = new URL(r.url());
      if (
        u.origin !== new URL(origin).origin ||
        !["GET", "HEAD"].includes(r.method()) ||
        /^\/(?:admin|api\/admin)(?:\/|$)/.test(u.pathname)
      ) {
        external.add(u.origin + u.pathname);
        await route.abort("blockedbyclient");
      } else await route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !/ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(m.text()))
        errors.push(m.text());
    });
    page.on("requestfailed", (r) => {
      if (
        !external.has(new URL(r.url()).origin + new URL(r.url()).pathname) &&
        r.failure()?.errorText !== "net::ERR_ABORTED"
      )
        failures.push(`${r.resourceType()} · ${r.url()} · ${r.failure()?.errorText}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) badResponses.push(`${r.status()} · ${r.url()}`);
      if (r.request().resourceType() === "image")
        imageResponses.set(r.url(), { status: r.status(), type: r.headers()["content-type"] || "" });
    });
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(5000);
    });
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 18000 });
    await page.waitForLoadState("load", { timeout: 8000 }).catch(() => {});
    // Wait for the actual H1/main, not only the streamed loading shell.
    const ready = await page
      .locator("main h1, [data-seo-main-content] h1, article h1")
      .first()
      .waitFor({ state: "visible", timeout: 7000 })
      .then(
        () => true,
        () => false,
      );
    await page
      .evaluate(() => Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 2500))]))
      .catch(() => {});
    await page.waitForTimeout(300);
    const initial = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    const initialPositions = await page.evaluateHandle(
      () => new WeakMap(Array.from(document.images).map((i) => [i, i.getBoundingClientRect().top])),
    );
    // Trigger lazy images in the public page; no form submissions, clicks or destructive interactions.
    const scroll = await page.evaluate(async () => {
      let complete = false;
      for (let i = 0; i < 36; i++) {
        const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
        const next = Math.min(max, i * innerHeight * 0.85);
        window.scrollTo(0, next);
        await new Promise((r) => setTimeout(r, 90));
        if (next >= max) {
          complete = true;
          break;
        }
      }
      return complete;
    });
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      Promise.race([
        Promise.allSettled(
          Array.from(document.images)
            .filter((i) => i.getBoundingClientRect().width > 0)
            .map((i) => i.decode()),
        ),
        new Promise((r) => setTimeout(r, 2200)),
      ]),
    );
    const dom = await page.evaluate((initialPositions) => {
      const primary = document.querySelector("[data-seo-main-content]") || document.querySelector("main");
      const h1 = Array.from((primary || document).querySelectorAll("h1"))
        .filter((x) => x.getClientRects().length && x.textContent?.trim())
        .map((x) => x.textContent.trim());
      const headings = Array.from((primary || document).querySelectorAll("h1,h2,h3,h4,h5,h6"))
        .filter((x) => x.getClientRects().length && !x.closest("nav,footer"))
        .map((x) => Number(x.tagName[1]));
      const images = Array.from(document.images).map((i) => {
        const rect = i.getBoundingClientRect();
        const chosen = i.currentSrc;
        let selectedWidth = null;
        try {
          const w = new URL(chosen).searchParams.get("w");
          if (w && /^\d+$/.test(w)) selectedWidth = Number(w);
        } catch {
          /* nieprawidłowy URL */
        }
        return {
          topBeforeScroll: initialPositions.get(i) ?? null,
          src: i.getAttribute("src"),
          currentSrc: chosen,
          srcset: i.getAttribute("srcset"),
          sizes: i.getAttribute("sizes"),
          complete: i.complete,
          naturalWidth: i.naturalWidth,
          width: rect.width,
          height: rect.height,
          dpr: devicePixelRatio,
          viewportHeight: innerHeight,
          loading: i.loading,
          fetchPriority: i.fetchPriority,
          widthAttr: i.getAttribute("width"),
          heightAttr: i.getAttribute("height"),
          aspectRatio: getComputedStyle(i).aspectRatio,
          position: getComputedStyle(i).position,
          alt: i.getAttribute("alt"),
          key: i.dataset.seoImage,
          decorative:
            i.dataset.seoDecorative === "true" ||
            i.getAttribute("aria-hidden") === "true" ||
            ["presentation", "none"].includes(i.getAttribute("role")),
          selectedWidth,
        };
      });
      const backgrounds = new Set();
      for (const el of document.querySelectorAll("body *")) {
        if (!el.getClientRects().length) continue;
        for (const pseudo of [null, "::before", "::after"]) {
          const style = getComputedStyle(el, pseudo);
          for (const m of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) {
            try {
              backgrounds.add(new URL(m[1], location.href).href);
            } catch {
              /* nieprawidłowy URL */
            }
          }
        }
      }
      const imageUrls = new Set(images.map((i) => i.currentSrc));
      const resources = performance
        .getEntriesByType("resource")
        .map((r) => ({
          url: r.name,
          bytes: r.encodedBodySize,
          transfer: r.transferSize,
          isImage: r.initiatorType === "img" || backgrounds.has(r.name) || imageUrls.has(r.name),
          background: backgrounds.has(r.name),
        }));
      const metas = Array.from(document.querySelectorAll("meta[name],meta[property]")).map((m) => ({
        key: (m.getAttribute("name") || m.getAttribute("property")).toLowerCase(),
        value: m.getAttribute("content") || "",
        inHead: document.head.contains(m),
      }));
      return {
        h1,
        headings,
        words: (primary?.innerText || document.querySelector("main")?.innerText || "")
          .trim()
          .split(/\s+/)
          .filter(Boolean).length,
        title: document.title,
        canonical: document.querySelector('link[rel="canonical"]')?.href || "",
        metas,
        images,
        resources,
        backgrounds: [...backgrounds],
        pictureSets: Array.from(document.querySelectorAll("picture source[srcset]")).map((s) =>
          s.getAttribute("srcset"),
        ),
        schemas: Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
          (s) => s.textContent || "",
        ),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    }, initialPositions);
    await initialPositions.dispose();
    const status = response?.status() ?? 0;
    add(
      "render",
      "DOM",
      status === 200 && ready && dom.words ? "ok" : "error",
      "Wyrenderowana treść po JavaScript",
      `HTTP ${status} · ${width}×${height} · ${dom.words} słów w treści głównej · H1: ${dom.h1.join(" / ") || "brak"}`,
    );
    add(
      "h1",
      "DOM",
      dom.h1.length === 1 ? "ok" : "warning",
      "H1 w widocznym DOM",
      `${dom.h1.length} · ${dom.h1.join(" / ")}`,
    );
    add(
      "headings",
      "DOM",
      dom.headings.length &&
        dom.headings[0] === 1 &&
        !dom.headings.some((h, i) => i > 0 && h > dom.headings[i - 1] + 1)
        ? "ok"
        : "warning",
      "Hierarchia nagłówków DOM",
      dom.headings.map((h) => "H" + h).join(" → ") || "Brak nagłówków",
    );
    add(
      "overflow",
      "Responsywność",
      Math.max(initial.overflow, dom.overflow) > 2 ? "warning" : "ok",
      "Poziomy overflow",
      `${Math.max(initial.overflow, dom.overflow, 0)} px · ${width} px`,
    );
    add(
      "scroll",
      "DOM",
      scroll ? "ok" : "skip",
      "Przewinięcie strony",
      scroll
        ? "Dotarto do końca strony w celu aktywacji lazy loading."
        : "Osiągnięto limit 36 kroków; część lazy loading może pozostać niezbadana.",
    );
    const uniqueErrors = [...new Set(errors)];
    add(
      "js",
      "DOM",
      uniqueErrors.length ? "error" : "ok",
      "Błędy JavaScript i hydratacji",
      uniqueErrors.join("\n") || "Nie zarejestrowano błędów podczas wejścia i przewijania.",
    );
    const failed = [...new Set([...failures, ...badResponses])];
    add(
      "network",
      "DOM",
      failed.length ? "error" : "ok",
      "Nieudane żądania wewnętrzne",
      failed.join("\n") || "Brak wykrytych nieudanych żądań.",
    );
    if (external.size)
      add(
        "external-assets",
        "DOM",
        "skip",
        "Zasoby zewnętrzne w przeglądarce",
        `${external.size} adresów pominiętych w izolowanym kontekście (mapy, integracje, CDN). Nie jest to błąd witryny.`,
      );
    const meta = (key) => dom.metas.find((m) => m.key === key)?.value || "";
    const norm = (v) => {
      try {
        return new URL(v).href;
      } catch {
        return "";
      }
    };
    const descriptionMeta = dom.metas.filter((m) => m.key === "description");
    add(
      "description-location",
      "DOM",
      descriptionMeta.some((m) => m.inHead && m.value === expected.description) ? "ok" : "warning",
      "Meta description w head",
      descriptionMeta.map((m) => `${m.inHead ? "head" : "poza head"} · ${m.value}`).join(" / ") ||
        "Brak meta description",
    );
    const expectedRobots = expected.index;
    const robots = dom.metas
      .filter((m) => ["robots", "googlebot"].includes(m.key))
      .map((m) => m.value)
      .join(",");
    for (const [id, actual, wanted] of [
      ["title", dom.title, expected.title],
      ["description", meta("description"), expected.description],
      ["canonical", norm(dom.canonical), norm(expected.canonical)],
    ])
      add(
        `meta-${id}`,
        "DOM",
        actual && actual === wanted ? "ok" : "warning",
        `Metadane DOM · ${id}`,
        `DOM: ${actual || "brak"} · HTML: ${wanted || "brak"}`,
      );
    if (expectedRobots !== null)
      add(
        "meta-robots",
        "DOM",
        !/\b(noindex|none)\b/i.test(robots) === expectedRobots ? "ok" : "warning",
        "Robots w DOM a efektywne HTTP",
        `DOM: ${robots || "brak"} · HTTP: ${expectedRobots ? "index" : "noindex"} (nagłówki HTTP mogą ograniczać indeksowanie niezależnie od DOM).`,
      );
    const images = dom.images.map((i) => ({
      ...i,
      responseType: imageResponses.get(i.currentSrc)?.type || "",
    }));
    // Cross-origin images were deliberately not loaded; do not report them as broken.
    const localImages = images.filter((i) => {
      try {
        return new URL(i.currentSrc || i.src, url).origin === new URL(origin).origin;
      } catch {
        return false;
      }
    });
    out.push(...evaluateImages(localImages, dom.resources, path, viewport, scroll));
    for (const [i, bg] of dom.backgrounds.entries()) {
      if (!bg.startsWith(origin + "/")) continue;
      const state = imageResponses.get(bg);
      const measured = dom.resources.find((r) => r.url === bg);
      add(
        `background-${i}`,
        "Obrazy responsywne",
        state?.status >= 400 ? "error" : (state?.status && state.status < 400) || measured ? "ok" : "skip",
        "Załadowanie tła CSS",
        `${bg} · ${state ? `${state.status} ${state.type}` : measured ? "Resource Timing" : "brak pomiaru"} · ${measured?.bytes ? Math.round(measured.bytes / 1024) + " KiB body" : "brak wagi"}`,
      );
    }
    // Verify actual srcset candidates once per page (desktop pass); bound work and explicitly report skipped candidates.
    if (viewport === "laptop") {
      const candidateSets = [...localImages.map((i) => i.srcset), ...dom.pictureSets];
      const candidates = [
        ...new Set(
          candidateSets
            .flatMap((set) => {
              if (!set || set.includes("data:")) return [];
              return set
                .split(",")
                .map((s) => s.trim().split(/\s+/)[0])
                .filter(Boolean);
            })
            .map((src) => {
              try {
                return new URL(src, url).href;
              } catch {
                return "";
              }
            })
            .filter((src) => {
              try {
                const u = new URL(src);
                return (
                  u.origin === new URL(origin).origin &&
                  (u.pathname === "/_next/image" ||
                    (!/^\/(?:admin|api|_next)(?:\/|$)/.test(u.pathname) &&
                      /\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(u.pathname)))
                );
              } catch {
                return false;
              }
            }),
        ),
      ];
      // Only test same-origin optimizer URLs emitted by the DOM. Avoid downloading every full-sized response: GET with Range, validate MIME and non-empty first bytes.
      const unique = candidates.slice(0, 256);
      const bad = [];
      let passed = 0,
        skipped = 0;
      const deadline = Date.now() + 45000;
      for (let i = 0; i < unique.length; i += 4) {
        if (Date.now() >= deadline) {
          skipped += unique.length - i;
          break;
        }
        await Promise.all(
          unique.slice(i, i + 4).map(async (src) => {
            try {
              const r = await fetch(src, {
                redirect: "error",
                signal: AbortSignal.timeout(5000),
                headers: { Accept: "image/avif,image/webp,image/*", Range: "bytes=0-63" },
              });
              const reader = r.body?.getReader();
              let bytes = 0;
              if (reader) {
                try {
                  const v = await reader.read();
                  bytes = v.value?.length ?? 0;
                } finally {
                  await reader.cancel();
                }
              }
              if (r.ok && r.headers.get("content-type")?.startsWith("image/") && bytes) passed++;
              else bad.push(`${r.status} · ${src}`);
            } catch {
              skipped++;
            }
          }),
        );
      }
      add(
        "candidate-http",
        "Obrazy responsywne",
        bad.length ? "error" : skipped || candidates.length > unique.length ? "skip" : passed ? "ok" : "skip",
        "Dostępność lokalnych wariantów srcset",
        `${passed}/${unique.length} odpowiedzi obrazowych GET · ${bad.join(" · ") || "bez błędnych odpowiedzi"} · ${skipped} pominiętych (timeout lub limit czasu) · ${Math.max(0, candidates.length - unique.length)} poza limitem. GET sprawdza MIME i początek odpowiedzi, nie pełne dekodowanie wszystkich wariantów.`,
      );
      if (skipped || candidates.length > unique.length)
        add(
          "candidate-limit",
          "Obrazy responsywne",
          "skip",
          "Niezweryfikowane warianty",
          `${skipped} pominiętych (timeout lub limit czasu); ${Math.max(0, candidates.length - unique.length)} poza limitem 256 na podstronę.`,
        );
    }
    return result(out, { schemas: viewport === "laptop" ? dom.schemas : undefined });
  } finally {
    await browser.close();
  }
}
// Preserve actionable evidence from Lighthouse without exporting complete DOM or page text.
function lighthouseEvidence(audit) {
  const result = [];
  const seen = new Set();
  function visit(value, depth = 0) {
    if (!value || typeof value !== "object" || depth > 7 || result.length >= 12) return;
    if (Array.isArray(value)) {
      for (const item of value.slice(0, 30)) visit(item, depth + 1);
      return;
    }
    const node = value.node || (value.type === "node" ? value : null);
    const fields = [
      node?.selector,
      node?.snippet,
      value.url,
      value.source?.url,
      value.reason,
      value.failureReason,
      value.wastedBytes != null ? `oszczędność ${value.wastedBytes} B` : null,
      value.score != null ? `score ${value.score}` : null,
    ]
      .filter((v) => typeof v === "string")
      .map((v) => v.slice(0, 450));
    if (fields.length) {
      const line = fields.join(" · ");
      if (!seen.has(line)) {
        seen.add(line);
        result.push(line);
      }
    }
    for (const [key, item] of Object.entries(value))
      if (key !== "node" && key !== "source") visit(item, depth + 1);
  }
  visit(audit?.details?.items);
  return result.length ? "\n" + result.join("\n") : "";
}
async function lighthouseAudit() {
  const { origin, path, strategy } = data;
  const url = localPageUrl(origin, path);
  if (!["mobile", "desktop"].includes(strategy)) throw new Error("Nieznana strategia.");
  const { chromium } = await import("playwright");
  const { launch } = await import("chrome-launcher");
  const lighthouse = (await import("lighthouse")).default;
  const chrome = await launch({
    chromePath: process.env.SEO_CHROMIUM_PATH || chromium.executablePath(),
    chromeFlags: ["--headless=new", "--disable-dev-shm-usage", "--no-first-run"],
    logLevel: "silent",
  });
  try {
    const flags = {
      port: chrome.port,
      output: "json",
      logLevel: "silent",
      onlyCategories: ["performance", "seo", "accessibility"],
      maxWaitForLoad: 35000,
    };
    const config =
      strategy === "desktop"
        ? {
            extends: "lighthouse:default",
            settings: {
              formFactor: "desktop",
              throttlingMethod: "simulate",
              screenEmulation: {
                mobile: false,
                width: 1440,
                height: 900,
                deviceScaleFactor: 1,
                disabled: false,
              },
              throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 },
            },
          }
        : undefined;
    const run = await lighthouse(url, flags, config);
    const lhr = run?.lhr;
    if (!lhr || lhr.runtimeError)
      throw new Error(lhr?.runtimeError?.message || "Lighthouse nie zwrócił raportu.");
    const out = [];
    const add = (id, status, label, detail) =>
      out.push(check(path, `lh-${strategy}`, id, "Lighthouse – laboratorium", status, label, detail));
    for (const [key, name, lim] of [
      ["largest-contentful-paint", "LCP", thresholds.lcp],
      ["cumulative-layout-shift", "CLS", thresholds.cls],
      ["total-blocking-time", "TBT (nie INP)", thresholds.tbt],
    ]) {
      const a = lhr.audits[key];
      add(
        key,
        metricStatus(a?.numericValue, lim),
        `${name} · ${strategy}`,
        a?.displayValue || "Brak pomiaru.",
      );
    }
    for (const [key, name] of [
      ["performance", "Wydajność"],
      ["seo", "SEO"],
      ["accessibility", "Dostępność"],
    ]) {
      const n = lhr.categories?.[key]?.score;
      add(
        "score-" + key,
        n == null || key === "seo" ? "skip" : n >= 0.9 ? "ok" : "warning",
        `${name} Lighthouse · ${strategy}`,
        n == null
          ? "Brak wyniku"
          : `${Math.round(n * 100)}/100 · pomiar lokalny, nie ranking Google.${key === "seo" ? " Ocena zbiorcza nieuwzględniana: localhost ma celowy noindex." : ""}`,
      );
    }
    for (const [id, a] of Object.entries(lhr.audits))
      if (
        !["is-crawlable", "is-on-https"].includes(id) &&
        a.score !== null &&
        a.score < 0.9 &&
        ["numeric", "binary", "metricSavings", "opportunity"].includes(a.scoreDisplayMode) &&
        !["largest-contentful-paint", "cumulative-layout-shift", "total-blocking-time"].includes(id)
      ) {
        add(
          "opportunity-" + id,
          "warning",
          `${a.title} · ${strategy}`,
          `${a.displayValue || ""} · ${a.description || ""}${lighthouseEvidence(a)}`,
        );
      }
    for (const [id, name] of [
      ["first-contentful-paint", "FCP"],
      ["server-response-time", "Czas odpowiedzi serwera"],
      ["speed-index", "Speed Index"],
    ]) {
      const a = lhr.audits[id];
      if (a?.displayValue)
        add(
          "info-" + id,
          a.score === null ? "skip" : a.score >= 0.9 ? "ok" : "warning",
          `${name} · ${strategy}`,
          a.displayValue,
        );
    }
    for (const id of ["is-crawlable", "is-on-https"])
      if (lhr.audits[id]?.score === 0)
        add(
          "local-" + id,
          "skip",
          `${lhr.audits[id].title} · ${strategy}`,
          "Celowe ograniczenie środowiska localhost (noindex / HTTP). Sprawdź na domenie produkcyjnej.",
        );
    return result(out);
  } finally {
    await chrome.kill();
  }
}
async function schemaAudit() {
  const { path, canonical, scripts, vocabulary } = data;
  let vocab = null;
  const out = [];
  try {
    if (vocabulary) vocab = makeVocabulary(vocabulary);
  } catch (e) {
    out.push(
      check(
        path,
        "schema",
        "vocab",
        "Schema.org – słownik",
        "skip",
        "Słownik Schema.org niedostępny",
        e.message,
      ),
    );
  }
  if (!vocabulary)
    out.push(
      check(
        path,
        "schema",
        "vocab",
        "Schema.org – słownik",
        "skip",
        "Słownik Schema.org niedostępny",
        "Nie pobrano oficjalnego słownika.",
      ),
    );
  return result([...out, ...validateSchemas(scripts ?? [], vocab, path, canonical)]);
}
async function main() {
  if (mode === "status") {
    const { chromium } = await import("playwright");
    await import("lighthouse");
    await import("chrome-launcher");
    const executable = process.env.SEO_CHROMIUM_PATH || chromium.executablePath();
    if (!existsSync(executable)) throw new Error("Brak Chromium. Uruchom npx playwright install chromium.");
    return result([]);
  }
  if (mode === "browser") return browserAudit();
  if (mode === "lighthouse") return lighthouseAudit();
  if (mode === "external") {
    const r = await probeExternal(data.url);
    return result([
      check(
        data.url,
        "external",
        "http",
        "Odnośniki zewnętrzne",
        r.status,
        "Dostępność odnośnika zewnętrznego",
        r.detail,
      ),
    ]);
  }
  if (mode === "schema") return schemaAudit();
  throw new Error("Nieznany tryb.");
}
try {
  const r = await main();
  process.stdout.write(JSON.stringify(r));
} catch (e) {
  process.stdout.write(
    JSON.stringify({
      checks: [
        check(
          data.path || data.url || "/",
          "local-" + mode,
          data.viewport || data.strategy || "failed",
          mode === "browser"
            ? "DOM"
            : mode === "lighthouse"
              ? "Lighthouse – laboratorium"
              : mode === "schema"
                ? "Schema.org – słownik"
                : "Odnośniki zewnętrzne",
          "skip",
          "Nie udało się wykonać kontroli",
          e instanceof Error ? e.message : String(e),
        ),
      ],
      failed: true,
    }),
  );
}
