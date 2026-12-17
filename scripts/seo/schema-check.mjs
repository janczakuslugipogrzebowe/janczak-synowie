import { check } from "./local-checks.mjs";
const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const term = (v) =>
  String(typeof v === "object" && v !== null ? v["@id"] : v)
    .replace(/^https?:\/\/schema\.org\//, "")
    .replace(/^schema:/, "");
export function makeVocabulary(data) {
  const types = new Map(),
    props = new Map();
  for (const n of data?.["@graph"] ?? []) {
    const id = term(n["@id"]);
    const kinds = arr(n["@type"]);
    if (kinds.some((t) => /(?:^|[:/#])Class$/.test(t)))
      types.set(
        id,
        arr(n["rdfs:subClassOf"] ?? n["http://www.w3.org/2000/01/rdf-schema#subClassOf"]).map(term),
      );
    if (kinds.some((t) => /(?:^|[:/#])Property$/.test(t)))
      props.set(id, {
        domain: arr(
          n["schema:domainIncludes"] ??
            n["https://schema.org/domainIncludes"] ??
            n["http://schema.org/domainIncludes"],
        ).map(term),
        range: arr(
          n["schema:rangeIncludes"] ??
            n["https://schema.org/rangeIncludes"] ??
            n["http://schema.org/rangeIncludes"],
        ).map(term),
      });
  }
  if (types.size < 1 || props.size < 1) throw new Error("Nie udało się odczytać słownika Schema.org.");
  return { types, props };
}
export function validateSchemas(scripts, vocab, path, canonical) {
  const out = [];
  let seq = 0,
    objects = 0,
    checked = 0;
  const add = (status, label, detail) =>
    out.push(check(path, "schema", `${seq++}`, "Schema.org – słownik", status, label, detail));
  if (!scripts.length) {
    add("warning", "Brak JSON-LD", "W wyrenderowanym DOM nie znaleziono skryptów JSON-LD.");
    return out;
  }
  const ids = new Map();
  const inherits = (t, wanted, seen = new Set()) =>
    t === wanted ||
    (!seen.has(t) &&
      (seen.add(t), (vocab?.types.get(t) ?? []).some((parent) => inherits(parent, wanted, seen))));
  const present = (v) => v !== undefined && v !== null && v !== "" && (!Array.isArray(v) || v.length > 0);
  const visit = (v, loc, context) => {
    if (Array.isArray(v)) {
      v.forEach((x, i) => visit(x, `${loc}[${i}]`, context));
      return;
    }
    if (!v || typeof v !== "object") return;
    const ctx = v["@context"] ?? context;
    const simple =
      ctx === undefined ||
      ctx === "https://schema.org" ||
      ctx === "http://schema.org" ||
      ctx === "https://schema.org/" ||
      ctx === "http://schema.org/";
    if (!simple) {
      add(
        "skip",
        "Niestandardowy kontekst JSON-LD",
        `${loc} – walidator nie rozwija aliasów ani obcych kontekstów.`,
      );
      return;
    }
    const types = arr(v["@type"]).map(term);
    if (types.length) objects++;
    if (typeof v["@id"] === "string" && Object.keys(v).some((k) => !k.startsWith("@"))) {
      const key = new URL(v["@id"], canonical).href;
      const previous = ids.get(key);
      if (previous && previous.some((t) => !types.includes(t)) && types.some((t) => !previous.includes(t)))
        add(
          "warning",
          "Sprawdź współdzielone @id",
          `${loc} · ${key} · ${previous.join(", ")} / ${types.join(", ")} (wielotypowość może być prawidłowa).`,
        );
      ids.set(key, [...new Set([...(previous ?? []), ...types])]);
    }
    if (vocab && types.length) {
      for (const t of types) {
        checked++;
        if (!vocab.types.has(t)) add("warning", "Typ poza słownikiem Schema.org", `${loc}: ${t}`);
      }
    }
    for (const [key, value] of Object.entries(v)) {
      if (key === "@graph") {
        visit(value, `${loc}.@graph`, ctx);
        continue;
      }
      if (key.startsWith("@")) continue;
      const p = term(key);
      if (vocab && types.length) {
        checked++;
        const def = vocab.props.get(p);
        if (!def) add("warning", "Właściwość poza słownikiem Schema.org", `${loc}.${key}`);
        else {
          if (
            def.domain.length &&
            types.every((t) => vocab.types.has(t)) &&
            !types.some((t) => def.domain.some((d) => inherits(t, d)))
          )
            add(
              "warning",
              "Niestandardowe zastosowanie właściwości",
              `${loc}.${key} · typ: ${types.join(", ")} · domainIncludes: ${def.domain.join(", ")}`,
            );
          for (const x of arr(value)) {
            if (x && typeof x === "object" && x["@type"] && def.range.length) {
              const actual = arr(x["@type"]).map(term);
              if (
                actual.every((t) => vocab.types.has(t)) &&
                !actual.some((t) => def.range.some((r) => inherits(t, r)))
              )
                add(
                  "warning",
                  "Sprawdź typ wartości",
                  `${loc}.${key} · ${actual.join(", ")} · rangeIncludes: ${def.range.join(", ")}`,
                );
            }
          }
        }
      }
      if (["url", "sameAs", "image", "logo"].includes(p))
        for (const x of arr(value))
          if (typeof x === "string") {
            try {
              const u = new URL(x, canonical);
              if (!["http:", "https:"].includes(u.protocol)) throw new Error();
            } catch {
              add("warning", "Nieprawidłowy URL w JSON-LD", `${loc}.${key}: ${x}`);
            }
          }
      visit(value, `${loc}.${key}`, ctx);
    }
    if (types.includes("BreadcrumbList")) {
      const items = arr(v.itemListElement);
      const good =
        items.length > 0 &&
        items.every(
          (i, n) =>
            i &&
            Number(i.position) === n + 1 &&
            present(i.name ?? i.item?.name) &&
            (n === items.length - 1 || present(i.item)),
        );
      if (!good)
        add(
          "warning",
          "BreadcrumbList – pozycje i nazwy",
          `${loc}: sprawdź kolejność, nazwy i adresy elementów.`,
        );
    }
    if (types.some((t) => t === "LocalBusiness" || (vocab && inherits(t, "LocalBusiness")))) {
      for (const field of ["name", "address"])
        if (!present(v[field])) add("warning", "LocalBusiness – wymagane pole Google", `${loc}.${field}`);
      for (const field of ["telephone", "url"])
        if (!present(v[field])) add("warning", "LocalBusiness – zalecane dane", `${loc}.${field}`);
      if (v.address && typeof v.address === "object")
        for (const field of ["streetAddress", "addressLocality", "postalCode", "addressCountry"])
          if (!present(v.address[field]))
            add("warning", "Adres firmy – brak pola", `${loc}.address.${field}`);
    }
    if (types.includes("WebSite") && path === "/" && (!present(v.name) || !present(v.url)))
      add("warning", "WebSite – nazwa witryny", `${loc}: wymagane name i url.`);
  };
  for (const [i, s] of scripts.entries()) {
    try {
      const v = JSON.parse(s);
      if (!v || typeof v !== "object") throw new Error("Oczekiwano obiektu lub tablicy.");
      visit(v, `JSON-LD ${i + 1}`, undefined);
    } catch (e) {
      add("error", "Nieprawidłowy JSON-LD", `Skrypt ${i + 1}: ${e.message}`);
    }
  }
  add(
    vocab && checked
      ? out.some((c) => c.status === "error" || c.status === "warning")
        ? "warning"
        : "ok"
      : "skip",
    "Walidacja słownika Schema.org",
    `${objects} obiektów typowanych, ${checked} sprawdzeń nazw typów/właściwości. Domain/range to wskazówki; nie jest to pełny procesor JSON-LD ani Rich Results Test.`,
  );
  return out;
}
