// Pure helpers used by the local runner. No network access on import.
export const viewports = {
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 768, height: 1024, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  laptop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  desktop: { width: 2560, height: 1440, deviceScaleFactor: 1 },
};
export const thresholds = { lcp: [2500, 4000], cls: [0.1, 0.25], inp: [200, 500], tbt: [200, 600] };
export function metricStatus(value, limits) {
  return !Number.isFinite(value) || value < 0 ? "skip" : value <= limits[0] ? "ok" : "warning";
}
export function check(path, prefix, id, group, status, label, detail, extra = {}) {
  return {
    id: `${prefix}:${path}:${id}`,
    path,
    group,
    status,
    label,
    detail: String(detail).slice(0, 2400),
    ...extra,
  };
}
export function candidateUrls(srcset) {
  // The audited project uses URL + width/density descriptors; data URLs are deliberately not parsed.
  if (!srcset || srcset.includes("data:")) return [];
  return srcset
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [url, descriptor, ...rest] = s.split(/\s+/);
      return {
        url,
        descriptor: descriptor || "1x",
        valid:
          !rest.length &&
          (/^[1-9]\d*w$/.test(descriptor || "") ||
            (/^(?:\d+(?:\.\d+)?|\.\d+)x$/.test(descriptor || "1x") && parseFloat(descriptor || "1x") > 0)),
      };
    });
}
export function localPageUrl(origin, path) {
  const o = new URL(origin);
  if (
    o.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(o.hostname) ||
    o.username ||
    o.password ||
    o.pathname !== "/" ||
    o.search ||
    o.hash
  )
    throw new Error("Audyt przeglądarkowy tylko na localhost.");
  if (
    typeof path !== "string" ||
    !/^\/(?:[a-zA-Z0-9_/-]+)?$/.test(path) ||
    path.includes("//") ||
    /^\/(?:admin|api|_next)(?:\/|$)/.test(path)
  )
    throw new Error("Niedozwolony adres strony.");
  return new URL(path, o).href;
}
export function evaluateImages(images, resources, path, mode, scrollComplete = true) {
  const out = [];
  const add = (id, status, label, detail) =>
    out.push(check(path, `browser-${mode}`, id, "Obrazy responsywne", status, label, detail));
  const shown = images.filter((i) => i.width > 0 && i.height > 0);
  for (const [index, i] of shown.entries()) {
    const src = i.currentSrc || i.src || "(brak URL)";
    const altKey = i.key ? { imageKey: i.key } : {};
    if (!i.complete || !i.naturalWidth)
      add(
        `load-${index}`,
        !scrollComplete && i.loading === "lazy" ? "skip" : "error",
        "Niewczytany obraz w DOM",
        src,
      );
    if (!i.decorative && !i.alt?.trim())
      out.push(
        check(
          path,
          `browser-${mode}`,
          `alt-${index}`,
          "DOM",
          "warning",
          "Brak ALT w wyrenderowanym DOM",
          src,
          altKey,
        ),
      );
    if (i.complete && i.naturalWidth) {
      const r = resources.find((r) => r.url === src);
      add(
        `variant-${index}`,
        "ok",
        "Wariant pobrany przez przeglądarkę",
        `${Math.round(i.width)}×${Math.round(i.height)} CSS px · DPR ${i.dpr} · ${i.selectedWidth ? i.selectedWidth + "px wariant · " : ""}${i.responseType || "typ nieodczytany"} · ${r?.bytes ? Math.round(r.bytes / 1024) + " KiB body" : "brak pomiaru body"} · ${r?.transfer ? Math.round(r.transfer / 1024) + " KiB transferu" : "transfer 0 / nieudostępniony"} · ${src}`,
      );
    }
    if (
      !i.widthAttr &&
      !i.heightAttr &&
      i.position &&
      i.position !== "absolute" &&
      i.position !== "fixed" &&
      i.aspectRatio === "auto"
    )
      add(
        `space-${index}`,
        "warning",
        "Sprawdź rezerwację miejsca na obraz",
        `${src} · brak width/height i CSS aspect-ratio; układ może rezerwować miejsce w inny sposób.`,
      );
    if (i.srcset) {
      const candidates = candidateUrls(i.srcset);
      const valid =
        candidates.length > 0 &&
        candidates.every((c) => c.valid) &&
        new Set(candidates.map((c) => c.descriptor)).size === candidates.length &&
        new Set(candidates.map((c) => c.descriptor.slice(-1))).size === 1;
      add(
        `srcset-${index}`,
        valid ? "ok" : "warning",
        "Składnia srcset",
        `${candidates.length} wariantów · ${src}`,
      );
      if (candidates.some((c) => c.descriptor.endsWith("w")) && !i.sizes)
        add(`sizes-${index}`, "warning", "Brak sizes przy wariantach szerokości", src);
    }
    if (i.naturalWidth && i.width) {
      const needed = i.width * i.dpr; // naturalWidth can be density-corrected; use actual decoded candidate width when available.
      const candidateWidth = i.selectedWidth || null;
      if (candidateWidth !== null && candidateWidth > needed * 2 && candidateWidth - needed > 400)
        add(
          `oversize-${index}`,
          "warning",
          "Za duży wariant obrazu",
          `${candidateWidth}px vs około ${Math.round(needed)}px przy DPR ${i.dpr} · ${src}`,
        );
      if (candidateWidth !== null && candidateWidth < needed * 0.65)
        add(
          `undersize-${index}`,
          "warning",
          "Możliwe niedopasowanie rozdzielczości",
          `${candidateWidth}px vs około ${Math.round(needed)}px · ${src}`,
        );
    }
    if (
      i.topBeforeScroll !== null &&
      i.topBeforeScroll >= 0 &&
      i.topBeforeScroll < i.viewportHeight &&
      i.width * i.height > 50000 &&
      i.loading === "lazy"
    )
      add(`lazy-${index}`, "warning", "Duży obraz w pierwszym ekranie ma lazy loading", src);
  }
  add(
    "loaded",
    shown.length ? (shown.every((i) => i.complete && i.naturalWidth > 0) ? "ok" : "warning") : "skip",
    "Załadowane obrazy DOM",
    `${shown.filter((i) => i.complete && i.naturalWidth > 0).length}/${shown.length} widocznych obrazów; po przewinięciu strony.`,
  );
  const measured = resources.filter((r) => r.isImage && r.bytes > 0);
  const unknown = resources.filter((r) => r.isImage && !(r.bytes > 0));
  for (const [index, r] of measured.entries())
    if (r.bytes > 500000)
      add(
        `weight-${index}`,
        "warning",
        r.background ? "Ciężkie tło CSS" : "Ciężki pobrany wariant obrazu",
        `${Math.round(r.bytes / 1024)} KiB zakodowanej odpowiedzi · ${r.url}`,
      );
  add(
    "weight",
    measured.length ? "ok" : "skip",
    "Zmierzony rozmiar obrazów",
    `${measured.length} zasobów · ${Math.round(measured.reduce((n, r) => n + r.bytes, 0) / 1024)} KiB zakodowanego body; ${unknown.length} bez pomiaru (np. cache lub brak Timing-Allow-Origin). Próg 500 kB to wskazówka, nie reguła Google.`,
  );
  return out;
}
