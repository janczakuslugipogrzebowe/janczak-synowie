"use client";
import { useMemo, useRef, useState } from "react";
import { TbRefresh, TbSearch, TbChevronRight, TbDownload, TbPlayerStop } from "react-icons/tb";
import { fieldClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import type { SeoPage, SeoImageUse, ImageSeo, SeoRecord } from "@/lib/seo/registry-types";
import type { AuditBatch, AuditCheck, AuditedPage, AuditStatus } from "@/lib/seo/audit-types";
import { sameUrl, normalizedUrl, auditImageSource } from "@/lib/seo/audit-utils";
import { Metric, Panel, Status, statusLabels, post } from "./shared";
export type HealthResult = {
  checks: AuditCheck[];
  pages: AuditedPage[];
  origin: string;
  at: string;
  complete: boolean;
  mode?: "html" | "extended";
};
const endpoint = "/api/admin/seo/audit";
const localEndpoint = "/api/admin/seo/local-audit";
async function localPost<T>(data: unknown): Promise<T> {
  const r = await fetch(localEndpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(145000),
  });
  const body = await r.json();
  if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
  return body as T;
}

function aggregate(
  pages: AuditedPage[],
  checks: AuditCheck[],
  sitemap: string[] | null,
  domain: string,
  complete: boolean,
): AuditCheck[] {
  const out = [...checks, ...pages.flatMap((p) => p.checks)];
  const map = new Map(pages.map((p) => [p.path, p]));
  const good = pages.filter((p) => p.status === 200 && !p.soft404);
  const add = (id: string, group: string, status: AuditStatus, label: string, detail: string, path: string) =>
    out.push({ id, group, status, label, detail, path });
  for (const field of ["title", "description"] as const) {
    const groups = new Map<string, string[]>();
    for (const p of good) {
      if (!p[field]) continue;
      const key = p[field].trim().toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), p.path]);
    }
    for (const [key, paths] of groups)
      if (paths.length > 1)
        for (const path of paths)
          add(
            `duplicate:${field}:${path}`,
            "Metadane",
            "warning",
            `Powielony ${field === "title" ? "tytuł" : "opis"}`,
            `${paths.join(", ")} · ${key.slice(0, 100)}`,
            path,
          );
  }
  const identical = new Map<string, string[]>();
  for (const p of good) {
    if (p.contentFingerprint && !p.path.startsWith("/nekrologi/"))
      identical.set(p.contentFingerprint, [...(identical.get(p.contentFingerprint) ?? []), p.path]);
  }
  for (const paths of identical.values())
    if (paths.length > 1)
      for (const path of paths)
        add(
          `duplicate-content:${path}`,
          "Treść",
          "warning",
          "Identyczna treść główna",
          `Ta sama znormalizowana treść HTML: ${paths.join(", ")}`,
          path,
        );
  const sitemapSet = sitemap && new Set(sitemap.map((url) => normalizedUrl(url) || url));
  if (sitemapSet) {
    for (const p of good) {
      const self = sameUrl(p.canonical, domain + p.path),
        has = sitemapSet.has(normalizedUrl(domain + p.path));
      if (p.index && self && !has)
        add(`sitemap-missing:${p.path}`, "Indeksowanie", "error", "Brak adresu w sitemap", p.path, p.path);
      else if (has && (!p.index || !self))
        add(
          `sitemap-noindex:${p.path}`,
          "Indeksowanie",
          "error",
          "Niewłaściwy adres w sitemap",
          p.path,
          p.path,
        );
    }
    if (complete)
      for (const url of sitemapSet) {
        try {
          const u = new URL(url);
          if (u.origin !== domain || !map.has(u.pathname))
            add(
              `sitemap-extra:${url}`,
              "Indeksowanie",
              "warning",
              "Adres spoza rejestru",
              url,
              "/sitemap.xml",
            );
        } catch {
          add(
            `sitemap-invalid:${url}`,
            "Indeksowanie",
            "error",
            "Błędny adres w sitemap",
            url,
            "/sitemap.xml",
          );
        }
      }
  }
  for (const p of good) {
    if (p.canonical && !sameUrl(p.canonical, domain + p.path)) {
      try {
        const u = new URL(p.canonical);
        const target = map.get(u.pathname);
        if (u.origin !== domain || u.search || u.hash || (complete && !target))
          add(
            `canonical-target:${p.path}`,
            "Indeksowanie",
            "error",
            "Canonical poza rejestrem",
            p.canonical,
            p.path,
          );
        else if (
          target &&
          (target.soft404 ||
            (target.status !== 200 && target.status !== null) ||
            (p.index && target.index === false))
        )
          add(
            `canonical-target:${p.path}`,
            "Indeksowanie",
            "error",
            "Nieprawidłowy cel canonical",
            `${p.canonical} · HTTP ${target.status ?? "?"} · ${target.index === false ? "noindex" : ""}`,
            p.path,
          );
      } catch {
        add(
          `canonical-target:${p.path}`,
          "Indeksowanie",
          "error",
          "Nieprawidłowy URL canonical",
          p.canonical,
          p.path,
        );
      }
    }
  }
  for (const p of good) {
    for (const link of p.links) {
      const target = map.get(link);
      if (target?.soft404 || (target?.status && target.status !== 200))
        add(
          `broken:${p.path}:${link}`,
          "Linkowanie",
          "error",
          "Link do niedostępnej strony",
          `${link} · HTTP ${target.status}${target.soft404 ? " · soft 404" : ""}`,
          p.path,
        );
    }
    if (
      complete &&
      p.path !== "/" &&
      p.index &&
      !good.some((other) => other.path !== p.path && other.links.includes(p.path))
    )
      add(
        `orphan:${p.path}`,
        "Linkowanie",
        "warning",
        "Brak linków w zbadanym HTML",
        "Może być dostępna przez paginację lub JavaScript; sprawdź ręcznie.",
        p.path,
      );
  }
  return out;
}
export default function Health({
  pages,
  images,
  imageRecords,
  domain,
  result,
  setResult,
  editPage,
  editImage,
  stale,
}: {
  pages: SeoPage[];
  images: SeoImageUse[];
  imageRecords: Record<string, SeoRecord<ImageSeo>>;
  domain: string;
  result: HealthResult | null;
  setResult: (v: HealthResult) => void;
  editPage: (path: string) => void;
  editImage: (key: string) => void;
  stale: boolean;
}) {
  const [running, setRunning] = useState(false),
    [progress, setProgress] = useState(""),
    [filter, setFilter] = useState("problems"),
    [group, setGroup] = useState(""),
    [query, setQuery] = useState(""),
    [limit, setLimit] = useState(40);
  const cancel = useRef(false);
  const checks = useMemo(() => result?.checks ?? [], [result?.checks]);
  const count = (s: AuditStatus) => checks.filter((c) => c.status === s).length;
  const groups = [...new Set(checks.map((c) => c.group))];
  const coverageGroups = groups.filter((g) => checks.some((c) => c.group === g && c.status !== "skip"));
  const skipped = checks.filter((c) => c.status === "skip");
  const missing = images.filter((i) => {
    const v = imageRecords[i.key]?.published;
    return !v?.decorative && !(v?.alt ?? i.alt).trim();
  }).length;
  const visible = useMemo(
    () =>
      checks
        .filter(
          (c) =>
            (filter === "all" ||
              (filter === "problems" && (c.status === "error" || c.status === "warning")) ||
              filter === c.status) &&
            (!group || group === c.group) &&
            `${c.label} ${c.detail} ${c.path}`.toLowerCase().includes(query.toLowerCase()),
        )
        .sort(
          (a, b) =>
            ["error", "warning", "skip", "ok"].indexOf(a.status) -
            ["error", "warning", "skip", "ok"].indexOf(b.status),
        ),
    [checks, filter, group, query],
  );
  async function run(extended = false) {
    if (running) return;
    cancel.current = false;
    setRunning(true);
    const audited: AuditedPage[] = [],
      globalChecks: AuditCheck[] = [];
    let sitemap: string[] | null = null,
      origin = "",
      complete = false,
      htmlComplete = false;
    const mode: NonNullable<HealthResult["mode"]> = extended ? "extended" : "html";
    try {
      for (let i = 0; i < pages.length && !cancel.current; i += 4) {
        setProgress(`HTML i HTTP: ${i} / ${pages.length} stron`);
        const batch = await post<AuditBatch>(endpoint, {
          ids: pages.slice(i, i + 4).map((p) => p.id),
          global: i === 0,
        });
        origin = batch.origin;
        audited.push(...batch.pages);
        globalChecks.push(...batch.checks);
        if (i === 0) sitemap = batch.sitemap;
        setResult({
          checks: aggregate(audited, globalChecks, sitemap, domain, false),
          pages: [...audited],
          origin,
          at: new Date().toISOString(),
          complete: false,
          mode,
        });
      }
      const known = new Set(pages.map((p) => p.path));
      const links = [
        ...new Set([...audited.flatMap((p) => p.links), ...pages.flatMap((p) => p.aliases ?? [])]),
      ].filter((p) => !known.has(p));
      const resources = [
        ...links.map((path) => ({ path, kind: "link" as const })),
        ...[
          ...new Set([
            ...images.map((i) => auditImageSource(i.src, origin || domain, domain)),
            ...audited.flatMap((p) => p.images),
          ]),
        ]
          .filter(Boolean)
          .map((path) => ({ path, kind: "image" as const })),
      ];
      const registryMap = new Map(images.map((i) => [i.key, i]));
      const reportedKeys = new Set(
        audited.flatMap((p) => p.checks.filter((c) => c.label === "Brak ALT").map((c) => c.imageKey)),
      );
      for (const p of audited)
        for (const use of p.imageUses ?? []) {
          const record = registryMap.get(use.key);
          if (!record) {
            if (!globalChecks.some((c) => c.id === `unregistered:${p.path}:${use.key}`))
              globalChecks.push({
                id: `unregistered:${p.path}:${use.key}`,
                group: "Zdjęcia",
                status: "warning",
                label: "Zdjęcie poza menedżerem ALT",
                detail: use.key,
                path: p.path,
              });
            continue;
          }
          const value = imageRecords[use.key]?.published;
          const expectedAlt = value?.decorative ? "" : (value?.alt ?? record.alt);
          if (use.alt !== expectedAlt || use.decorative !== Boolean(value?.decorative))
            if (!globalChecks.some((c) => c.id === `alt-mismatch:${p.path}:${use.key}`))
              globalChecks.push({
                id: `alt-mismatch:${p.path}:${use.key}`,
                group: "Zdjęcia",
                status: "warning",
                label: "ALT w HTML różni się od publikacji",
                detail: `HTML: ${use.alt || "(pusty)"} · CMS: ${expectedAlt || "(pusty)"}`,
                path: p.path,
                imageKey: use.key,
              });
        }
      for (const image of images) {
        const value = imageRecords[image.key]?.published;
        if (!value?.decorative && !(value?.alt ?? image.alt).trim() && !reportedKeys.has(image.key))
          globalChecks.push({
            id: `config-alt:${image.key}`,
            group: "Zdjęcia",
            status: "warning",
            label: "Brak ALT w konfiguracji CMS",
            detail: image.label + " · " + image.src,
            path: image.paths[0] ?? "/",
            imageKey: image.key,
          });
      }
      const eligibleResources = resources.filter((r, i) => {
        if (r.path.length <= 800 && !/^(data:|blob:)/i.test(r.path)) return true;
        globalChecks.push({
          id: `resource-unsupported:${i}`,
          group: r.kind === "image" ? "Zdjęcia" : "Linkowanie",
          status: "skip",
          label: "Zasób poza zakresem HTTP",
          detail: "Adres osadzony lub przekraczający limit 800 znaków.",
          path: r.path.slice(0, 160),
        });
        return false;
      });
      for (let i = 0; i < eligibleResources.length && !cancel.current; i += 4) {
        setProgress(`Linki i zdjęcia: ${i} / ${eligibleResources.length} zasobów`);
        const batch = await post<{ checks: AuditCheck[] }>(endpoint, {
          resources: eligibleResources.slice(i, i + 4),
        });
        globalChecks.push(
          ...batch.checks.map((c) => ({
            ...c,
            sourcePages: audited
              .filter((p) => p.links.includes(c.path) || p.images.includes(c.path))
              .map((p) => p.path),
          })),
        );
      }
      htmlComplete =
        !cancel.current && audited.length === pages.length && audited.every((p) => p.status !== null);
      let advancedComplete = false;
      const skip = (id: string, label: string, detail: string) =>
        globalChecks.push({
          id: `scope:${id}`,
          group: "Zakres audytu",
          status: "skip",
          label,
          detail,
          path: "/",
        });
      skip(
        "google",
        "Indeks Google",
        "Sprawdź URL Inspection w integracjach; audyt HTTP nie potwierdza indeksacji.",
      );
      if (extended && htmlComplete) {
        let enabled = false;
        try {
          await localPost<{ enabled: boolean }>({ mode: "status" });
          enabled = true;
        } catch (e) {
          skip(
            "local-disabled",
            "Audyt lokalny niedostępny",
            e instanceof Error ? e.message : "Sprawdź SEO_LOCAL_AUDIT=1.",
          );
        }
        if (enabled) {
          const paths = pages.filter((p) =>
            audited.some((a) => a.path === p.path && a.status === 200 && !a.soft404),
          );
          const viewports = ["mobile", "tablet", "laptop", "desktop"] as const;
          const strategies = ["mobile", "desktop"] as const;
          const external = [...new Set(audited.flatMap((p) => p.externalLinks ?? []))];
          const total = paths.length * (viewports.length + strategies.length) + external.length;
          let done = 0;
          let interrupted = false;
          const update = () =>
            setResult({
              checks: aggregate(audited, globalChecks, sitemap, domain, false),
              pages: [...audited],
              origin,
              at: new Date().toISOString(),
              complete: false,
              mode,
            });
          const perform = async (
            data: Record<string, unknown>,
            path: string,
            category: string,
            label: string,
            sourcePages?: string[],
          ) => {
            try {
              const r = await localPost<{ checks: AuditCheck[]; failed?: boolean }>(data);
              globalChecks.push(
                ...r.checks.map((c) =>
                  sourcePages
                    ? { ...c, sourcePages, detail: c.detail + " · Adres bazowy bez query/fragmentu." }
                    : c,
                ),
              );
              if (r.failed) interrupted = true;
            } catch (e) {
              interrupted = true;
              globalChecks.push({
                id: `local-error:${done}:${path}`,
                group: category,
                status: "skip",
                label,
                detail: e instanceof Error ? e.message : "Kontrola nie powiodła się.",
                path,
                sourcePages,
              });
            } finally {
              done++;
              update();
            }
          };
          // Each request starts one isolated local browser or link check; cancellation stops before the next task.
          for (const p of paths) {
            if (cancel.current) break;
            const a = audited.find((x) => x.path === p.path)!;
            for (const viewport of viewports) {
              if (cancel.current) break;
              setProgress(`DOM i obrazy: ${done + 1}/${total} · ${p.path} · ${viewport}`);
              await perform(
                {
                  mode: "browser",
                  id: p.id,
                  viewport,
                  expected: {
                    title: a.title,
                    description: a.description,
                    canonical: a.canonical,
                    index: a.index,
                  },
                },
                p.path,
                "DOM",
                `Renderowanie · ${viewport}`,
              );
            }
          }
          for (const url of external) {
            if (cancel.current) break;
            setProgress(`Linki zewnętrzne: ${done + 1}/${total} · ${url}`);
            await perform(
              { mode: "external", url },
              url,
              "Odnośniki zewnętrzne",
              "Dostępność odnośnika",
              audited.filter((p) => p.externalLinks?.includes(url)).map((p) => p.path),
            );
          }
          for (const p of paths) {
            if (cancel.current) break;
            for (const strategy of strategies) {
              if (cancel.current) break;
              setProgress(`Lighthouse i CrUX: ${done + 1}/${total} · ${p.path} · ${strategy}`);
              await perform(
                { mode: "lighthouse", id: p.id, strategy },
                p.path,
                "Lighthouse – laboratorium",
                `Pomiar · ${strategy}`,
              );
            }
          }
          advancedComplete = !cancel.current && done === total && !interrupted;
          if (paths.length !== pages.length)
            skip(
              "missing-pages",
              "Nie wszystkie adresy nadawały się do renderowania",
              `${paths.length}/${pages.length} stron dostępnych bez błędu HTTP/soft 404.`,
            );
          if (cancel.current)
            skip(
              "local-cancelled",
              "Audyt lokalny przerwany",
              `Wykonano ${done}/${total} zadań rozszerzonych.`,
            );
          skip(
            "schema-google",
            "Zewnętrzna walidacja Google",
            "Własna walidacja słownika Schema.org nie zastępuje pełnego procesora JSON-LD i Rich Results Test. Sprawdź kwalifikowalność w oficjalnym narzędziu Google.",
          );
          skip(
            "interaction",
            "Interakcje użytkownika",
            "Przeglądarka ładuje publiczne strony i przewija je; nie klika przycisków, nie wysyła formularzy i nie testuje wszystkich stanów aplikacji.",
          );
        }
      }
      if (!extended || !htmlComplete || !advancedComplete) {
        if (!extended || !htmlComplete) {
          skip("render", "Renderowanie JavaScript", "Wymaga pełnego audytu lokalnego (Chromium).");
          skip("cwv", "Core Web Vitals", "Wymaga pełnego audytu lokalnego (Lighthouse / opcjonalnie CrUX).");
          skip(
            "schema-google",
            "Walidacja słownika Schema.org",
            "Wymaga pełnego audytu lokalnego; walidacja Google pozostaje odrębna.",
          );
          skip(
            "external-links",
            "Odnośniki zewnętrzne",
            `Wykryto ${new Set(audited.flatMap((p) => p.externalLinks ?? [])).size} adresów. Weryfikacja w pełnym audycie lokalnym.`,
          );
          skip(
            "image-variants",
            "Warianty responsywne obrazów",
            "Wymaga pełnego audytu lokalnego (Chromium).",
          );
        }
      }
      complete = htmlComplete && (!extended || advancedComplete);
    } catch (e) {
      globalChecks.push({
        id: "audit-error",
        group: "Audyt",
        status: "skip",
        label: "Audyt przerwany",
        detail: e instanceof Error ? e.message : "Błąd",
        path: "/",
      });
    } finally {
      setResult({
        checks: aggregate(audited, globalChecks, sitemap, domain, htmlComplete),
        pages: audited,
        origin,
        at: new Date().toISOString(),
        complete,
        mode,
      });
      setRunning(false);
      setProgress(complete ? "Audyt zakończony." : "Audyt częściowy.");
    }
  }
  function download() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "janczak-seo-audit.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-[#193027] p-6 text-white sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-32 size-[30rem] rounded-full border border-[#e4c894]/20"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[65ch]">
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#e4c894]">
              DIAGNOSTYKA WITRYNY
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl">Health Check</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              Audyt HTML sprawdza odpowiedzi publiczne i konfigurację SEO. Pełny audyt lokalny dodaje Chromium
              w 4 rozdzielczościach, linki zewnętrzne, słownik Schema.org i Lighthouse mobile/desktop. Wyniki
              nie są oceną rankingu Google.
            </p>
            <p className="mt-4 text-xs text-[#e4c894]">
              {result
                ? `${result.complete ? (result.mode === "extended" ? "Ostatni pełny audyt lokalny" : "Ostatni audyt HTML") : "Audyt częściowy"}: ${new Date(result.at).toLocaleString("pl-PL")} · ${result.origin || "nie ustalono adresu"}`
                : "Nie wykonano jeszcze audytu w tej sesji."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <button
                type="button"
                className={subtleButton}
                onClick={() => {
                  cancel.current = true;
                }}
              >
                <TbPlayerStop /> Zatrzymaj po partii
              </button>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg bg-[#e6c991] px-5 py-3 text-sm font-bold text-[#193027] hover:bg-[#f4dca8]"
                onClick={() => void run(true)}
              >
                <TbRefresh size={19} /> Pełny audyt lokalny
              </button>
            )}
            {!running && (
              <button type="button" className={subtleButton} onClick={() => void run(false)}>
                Audyt HTML
              </button>
            )}
            {result && (
              <button type="button" className={subtleButton} onClick={download}>
                <TbDownload /> JSON
              </button>
            )}
          </div>
        </div>
        {progress && (
          <p role="status" className="relative mt-5 border-t border-white/15 pt-4 text-sm">
            {progress}
          </p>
        )}
      </div>
      {stale && result && (
        <div className="rounded-xl border border-[#e5d4ad] bg-[#fbf6e8] px-5 py-3 text-sm text-[#84642b]">
          Po audycie zmieniono opublikowane ustawienia SEO. Uruchom go ponownie.
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric
          label="Adresy"
          value={
            result ? `${result.pages.filter((p) => p.status !== null).length}/${pages.length}` : pages.length
          }
          detail={result ? "Odebrane odpowiedzi HTTP" : "Opublikowane strony"}
        />
        <Metric
          label="Poprawne testy"
          value={result ? count("ok") : "—"}
          detail="Faktycznie wykonane kontrole"
          tone="ok"
        />
        <Metric
          label="Ostrzeżenia"
          value={result ? count("warning") : "—"}
          detail="Do sprawdzenia"
          tone="warning"
        />
        <Metric label="Błędy" value={result ? count("error") : "—"} detail="Wymagają naprawy" tone="error" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_.7fr]">
        <Panel
          title="Pokrycie audytu"
          description="Zaliczone kontrole według kategorii; pominięte nie są liczone."
        >
          <div className="space-y-5 p-5 sm:p-7">
            {coverageGroups.length ? (
              coverageGroups.map((g) => {
                const list = checks.filter((c) => c.group === g),
                  valid = list.filter((c) => c.status !== "skip"),
                  ok = valid.filter((c) => c.status === "ok").length;
                return (
                  <div key={g}>
                    <div className="mb-1.5 flex justify-between gap-3 text-sm">
                      <span>{g}</span>
                      <span className="tabular-nums text-[#627366]">
                        {ok}/{valid.length} · {list.length - valid.length} pom.
                      </span>
                    </div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-[#ecece6]">
                      {valid.length > 0 && (
                        <>
                          <span className="bg-[#65856a]" style={{ width: `${(ok / valid.length) * 100}%` }} />
                          <span
                            className="bg-[#c6a262]"
                            style={{
                              width: `${(valid.filter((c) => c.status === "warning").length / valid.length) * 100}%`,
                            }}
                          />
                          <span
                            className="bg-[#b85b56]"
                            style={{
                              width: `${(valid.filter((c) => c.status === "error").length / valid.length) * 100}%`,
                            }}
                          />
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-8 text-sm text-[#67766a]">Uruchom audyt, aby wypełnić raport wynikami.</p>
            )}
          </div>
        </Panel>
        <Panel
          title="Stan treści"
          description="Rejestr opublikowanych danych CMS, niezależny od audytu HTTP."
        >
          <div className="space-y-4 p-5 sm:p-7">
            <div className="flex justify-between gap-3">
              <span className="text-sm">Wykorzystania zdjęć w rejestrze</span>
              <strong>{images.length}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-sm">Brak ALT (unikalne rekordy)</span>
              <Status value={missing ? "warning" : "ok"}>{missing}</Status>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-sm">Kontrole niezweryfikowane</span>
              <strong>{result ? count("skip") : "—"}</strong>
            </div>
            <p className="border-t border-[#e7e5df] pt-4 text-xs leading-relaxed text-[#68756b]">
              Tła oraz obrazy dekoracyjne nie wymagają opisowego ALT. Jeden rekord ALT może występować na
              wielu stronach; raport HTML liczy wystąpienia. Audyt lokalny bada DOM po załadowaniu i
              przewinięciu. Lighthouse to pomiar laboratoryjny, a CrUX dotyczy publicznej domeny. Brak danych
              nie jest błędem.
            </p>
          </div>
        </Panel>
      </div>
      {!!skipped.length && (
        <Panel
          title="Kontrole niezweryfikowane i ograniczenia"
          description={`${skipped.length} pominiętych kontroli – nie obniżają wyniku wykonanych testów.`}
        >
          <div className="space-y-2 p-5 sm:p-7">
            {[...new Set(skipped.map((c) => c.group))].map((g) => (
              <details key={g} className="rounded-lg border border-[#e7e5df] p-3">
                <summary className="cursor-pointer text-sm font-semibold text-[#253c2e]">
                  {g} · {skipped.filter((c) => c.group === g).length}
                </summary>
                <div className="mt-3 space-y-3">
                  {skipped
                    .filter((c) => c.group === g)
                    .map((c) => (
                      <div key={c.id} className="border-t border-[#e7e5df] pt-2">
                        <p className="text-sm font-semibold">{c.label}</p>
                        <p className="break-all text-xs text-[#68756b]">
                          {c.path} · {c.detail}
                        </p>
                      </div>
                    ))}
                </div>
              </details>
            ))}
          </div>
        </Panel>
      )}
      <Panel
        title="Wyniki kontroli"
        description={
          result
            ? `${visible.length} wyników po filtrach`
            : "Po uruchomieniu audytu znajdziesz tutaj konkretne problemy i adresy."
        }
      >
        <div className="grid gap-3 border-b border-[#e7e5df] p-4 md:grid-cols-[1fr_180px_180px]">
          <label className="relative">
            <TbSearch className="absolute left-3 top-3.5 text-[#8b978c]" />
            <input
              aria-label="Szukaj w raporcie"
              className={`${fieldClass} pl-9`}
              placeholder="Szukaj problemu lub adresu…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(40);
              }}
            />
          </label>
          <select
            aria-label="Status kontroli"
            className={fieldClass}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setLimit(40);
            }}
          >
            <option value="problems">Błędy i ostrzeżenia</option>
            <option value="all">Wszystkie statusy</option>
            {Object.entries(statusLabels).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Kategoria kontroli"
            className={fieldClass}
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              setLimit(40);
            }}
          >
            <option value="">Wszystkie kategorie</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
        {visible.slice(0, limit).map((c) => (
          <details key={c.id} className="group border-b border-[#eeede7] px-5 py-3.5 last:border-0">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 [&::-webkit-details-marker]:hidden">
              <Status value={c.status} />
              <div className="min-w-[180px] flex-1">
                <p className="text-sm font-semibold text-[#253c2e]">{c.label}</p>
                <p className="break-all text-xs text-[#69766b]">
                  {c.path} · {c.group}
                </p>
              </div>
              <TbChevronRight className="text-[#8f997f] transition-transform group-open:rotate-90" />
            </summary>
            <div className="mt-3 space-y-3 rounded-lg bg-[#f7f6f1] p-4">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#47584b]">
                {c.detail}
              </p>
              {!!c.sourcePages?.length && (
                <p className="break-all text-xs text-[#68756b]">Wykryto na: {c.sourcePages.join(" · ")}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {c.imageKey && images.some((i) => i.key === c.imageKey) ? (
                  <button type="button" className={subtleButton} onClick={() => editImage(c.imageKey!)}>
                    Edytuj ALT
                  </button>
                ) : null}
                {pages.some((p) => p.path === c.path) && (
                  <button type="button" className={subtleButton} onClick={() => editPage(c.path)}>
                    SEO podstrony
                  </button>
                )}
                {c.path.endsWith("/social-image") &&
                  c.sourcePages?.map((path) => (
                    <button key={path} type="button" className={subtleButton} onClick={() => editPage(path)}>
                      SEO: {path}
                    </button>
                  ))}
              </div>
            </div>
          </details>
        ))}
        {!visible.length && (
          <p className="p-8 text-center text-sm text-[#68756b]">
            {result ? "Brak wyników dla aktualnych filtrów." : "Brak wyników – audyt nie został wykonany."}
          </p>
        )}
        {visible.length > limit && (
          <div className="p-4 text-center">
            <button className={primaryButton} type="button" onClick={() => setLimit((n) => n + 40)}>
              Pokaż kolejne {Math.min(40, visible.length - limit)}
            </button>
          </div>
        )}
      </Panel>
    </div>
  );
}
