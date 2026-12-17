"use client";
import { useState } from "react";
import Image from "next/image";
import {
  TbSearch,
  TbPencil,
  TbArrowLeft,
  TbDeviceMobile,
  TbDeviceDesktop,
  TbCode,
  TbBrandGoogle,
  TbShare,
  TbExternalLink,
} from "react-icons/tb";
import { Field, fieldClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import { emptySeo, seoImage, type PageSeo, type SeoSettings } from "@/lib/seo/schema";
import type { SeoPage, SeoRecord } from "@/lib/seo/registry-types";
import { resolveMetadata } from "@/lib/seo/resolve";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { External, Panel, Status, kinds } from "./shared";
import type { HealthResult } from "./health";
export const sourceSeo = (p: SeoPage, global: SeoSettings) =>
  p.legacy ?? global.pages[p.path] ?? { ...emptySeo(), index: p.fallback.index ?? true };
export const liveSeo = (p: SeoPage, global: SeoSettings, records: Record<string, SeoRecord<PageSeo>>) =>
  records[p.id]?.published ?? sourceSeo(p, global);
export type SavePage = (id: string, v: PageSeo | null, publish: boolean) => Promise<void>;
const inputFields = [
  ["title", "Meta title"],
  ["description", "Meta description"],
  ["ogTitle", "Tytuł Open Graph"],
  ["ogDescription", "Opis Open Graph"],
  ["image", "Grafika Open Graph"],
  ["imageAlt", "ALT grafiki Open Graph"],
  ["twitterTitle", "Tytuł X / Twitter"],
  ["twitterDescription", "Opis X / Twitter"],
  ["twitterImage", "Grafika X / Twitter"],
] as const;
function textField(
  k: (typeof inputFields)[number][0],
  label: string,
  value: PageSeo,
  change: (k: (typeof inputFields)[number][0], v: string) => void,
  placeholder?: string,
) {
  const text = value[k] ?? "";
  return (
    <Field
      key={k}
      label={label}
      hint={
        k === "title" || k === "description"
          ? `${text.length} znaków wpisanych ręcznie. Puste pole = wartość automatyczna.`
          : undefined
      }
    >
      {/description/i.test(k) ? (
        <textarea
          className={fieldClass}
          rows={3}
          value={text}
          placeholder={placeholder}
          onChange={(e) => change(k, e.target.value)}
        />
      ) : (
        <input
          className={fieldClass}
          value={text}
          placeholder={placeholder}
          onChange={(e) => change(k, e.target.value)}
        />
      )}
    </Field>
  );
}
function escapeAttr(s: string) {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function absolute(src: string, domain: string) {
  try {
    return new URL(src, domain).href;
  } catch {
    return src;
  }
}
function safePreview(src: string) {
  try {
    return /^\/nekrologi\/[a-z0-9-]+\/(?:opengraph-image|social-image)$/.test(src) || !!seoImage(src);
  } catch {
    return false;
  }
}
function Preview({
  m,
  domain,
  path,
}: {
  m: ReturnType<typeof resolveMetadata>;
  domain: string;
  path: string;
}) {
  const [tab, setTab] = useState<"google" | "social" | "code">("google"),
    [mobile, setMobile] = useState(false);
  const raw = [
    `<title>${escapeAttr(m.title)}</title>`,
    `<meta name="description" content="${escapeAttr(m.description)}">`,
    `<link rel="canonical" href="${escapeAttr(m.canonical)}">`,
    `<meta name="robots" content="${m.index ? "index" : "noindex"}, ${m.follow ? "follow" : "nofollow"}">`,
    ...Object.entries({
      "og:title": m.ogTitle,
      "og:description": m.ogDescription,
      "og:url": m.canonical,
      "og:image": m.image ? absolute(m.image, domain) : "",
      "og:image:alt": m.imageAlt,
    })
      .filter(([, v]) => v)
      .map(([k, v]) => `<meta property="${k}" content="${escapeAttr(v)}">`),
    ...Object.entries({
      "twitter:card": m.twitterImage ? "summary_large_image" : "summary",
      "twitter:title": m.twitterTitle,
      "twitter:description": m.twitterDescription,
      "twitter:image": m.twitterImage ? absolute(m.twitterImage, domain) : "",
    })
      .filter(([, v]) => v)
      .map(([k, v]) => `<meta name="${k}" content="${escapeAttr(v)}">`),
  ].join("\n");
  return (
    <Panel
      title="Podgląd metadanych"
      description="Obliczony tym samym generatorem, którego używa publiczna witryna."
    >
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["google", "Google", TbBrandGoogle],
              ["social", "Social", TbShare],
              ["code", "HTML", TbCode],
            ] as const
          ).map(([k, l, I]) => (
            <button
              type="button"
              className={tab === k ? primaryButton : subtleButton}
              key={k}
              onClick={() => setTab(k)}
            >
              <I size={17} />
              {l}
            </button>
          ))}
        </div>
        {tab === "google" && (
          <>
            <div className="flex gap-2">
              <button
                className={mobile ? subtleButton : primaryButton}
                type="button"
                aria-label="Desktop"
                onClick={() => setMobile(false)}
              >
                <TbDeviceDesktop />
              </button>
              <button
                className={mobile ? primaryButton : subtleButton}
                type="button"
                aria-label="Mobile"
                onClick={() => setMobile(true)}
              >
                <TbDeviceMobile />
              </button>
            </div>
            <div
              className={`mx-auto rounded-xl border border-[#e1e3dc] bg-white p-5 ${mobile ? "max-w-[360px]" : "w-full"}`}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#193027] font-display text-[#e4c894]">
                  J
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-[#202124]">Janczak i Synowie</p>
                  <p className="break-all text-xs text-[#4d5156]">
                    {domain.replace(/^https:\/\//, "")}
                    {path}
                  </p>
                </div>
              </div>
              <p className="mt-3 break-words text-xl leading-snug text-[#1a0dab]">{m.title}</p>
              <p className="mt-2 break-words text-sm leading-relaxed text-[#4d5156]">{m.description}</p>
            </div>
            <p className="text-xs text-[#6d756d]">Google może samodzielnie zmienić tytuł lub opis wyniku.</p>
          </>
        )}
        {tab === "social" && (
          <div className="overflow-hidden rounded-xl border border-[#e1e3dc]">
            <div className="relative aspect-[1.91/1] bg-[#193027]">
              {m.image && safePreview(m.image) ? (
                <Image
                  src={m.image}
                  alt={m.imageAlt}
                  fill
                  unoptimized
                  sizes="480px"
                  className="object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-sm text-[#e4c894]">Brak grafiki OG</div>
              )}
            </div>
            <div className="bg-[#f3f4f3] p-4">
              <p className="text-[10px] uppercase text-[#6d756d]">{domain.replace(/^https:\/\//, "")}</p>
              <p className="mt-1 break-words font-semibold">{m.ogTitle}</p>
              <p className="mt-1 break-words text-sm text-[#6d756d]">{m.ogDescription}</p>
            </div>
          </div>
        )}
        {tab === "code" && (
          <pre className="max-h-[440px] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#193027] p-4 text-xs leading-relaxed text-[#e2e8de]">
            {raw}
          </pre>
        )}
        <div className="border-t border-[#e6e4dc] pt-4">
          <Status value={m.index ? "ok" : "neutral"}>
            {m.index ? "Indeksowanie dozwolone" : "Efektywny noindex"}
          </Status>
        </div>
      </div>
    </Panel>
  );
}
function Detail({
  page,
  pages,
  global,
  domain,
  production,
  record,
  save,
  back,
  result,
  disabled,
}: {
  page: SeoPage;
  pages: SeoPage[];
  global: SeoSettings;
  domain: string;
  production: boolean;
  record?: SeoRecord<PageSeo>;
  save: SavePage;
  back: () => void;
  result: HealthResult | null;
  disabled: boolean;
}) {
  const inherited = sourceSeo(page, global);
  const [value, setValue] = useState<PageSeo>(() => record?.draft ?? record?.published ?? inherited);
  const [advanced, setAdvanced] = useState(false),
    [confirm, setConfirm] = useState<"reset" | "index" | null>(null);
  const current = resolveMetadata(
    global,
    page.path,
    page.kind === "service" || page.kind === "obituary"
      ? { ...page.fallback, eligible: value.index }
      : page.fallback,
    value,
    domain,
    production,
  );
  const live = resolveMetadata(
    global,
    page.path,
    page.fallback,
    record?.published ?? inherited,
    domain,
    production,
  );
  const change = <K extends keyof PageSeo>(key: K, v: PageSeo[K]) =>
    setValue((prev) => ({ ...prev, [key]: v }));
  const checks = result?.checks.filter((c) => c.path === page.path) ?? [];
  const dirty = JSON.stringify(value) !== JSON.stringify(record?.draft ?? record?.published ?? inherited);
  const draftOnly = record && JSON.stringify(record.draft) !== JSON.stringify(record.published);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className={subtleButton} type="button" onClick={back}>
          <TbArrowLeft /> Wszystkie podstrony
        </button>
        <External href={domain + page.path}>Otwórz publiczny adres</External>
      </div>
      <div className="rounded-2xl bg-[#193027] p-6 text-white">
        <p className="text-xs uppercase tracking-[.2em] text-[#e4c894]">{kinds[page.kind]} / SEO podstrony</p>
        <h2 className="mt-2 break-words font-display text-4xl">{page.label}</h2>
        <p className="mt-2 break-all text-sm text-white/70">{page.path}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Status value={live.index ? "ok" : "neutral"}>
            {live.index ? "Index – opublikowane" : "Noindex – opublikowane"}
          </Status>
          <Status value={record?.published ? "ok" : "neutral"}>
            {record?.published ? "Indywidualne SEO" : "Dziedziczone SEO"}
          </Status>
          {draftOnly && <Status value="warning">Szkic oczekuje</Status>}
        </div>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]">
        <div className="space-y-5">
          <Panel
            title="Wyniki wyszukiwania"
            description="Puste pola dziedziczą wartości z treści i konfiguracji globalnej."
          >
            <div className="space-y-5 p-5 sm:p-7">
              {inputFields
                .slice(0, 2)
                .map(([k, l]) =>
                  textField(k, l, value, change, k === "title" ? current.title : current.description),
                )}
              <div className="rounded-lg bg-[#f7f6f1] p-4">
                <p className="text-xs font-semibold text-[#6b766b]">
                  Efektywny tytuł · {current.title.length} znaków
                </p>
                <p className="mt-1 text-sm font-medium">{current.title}</p>
              </div>
            </div>
          </Panel>
          <Panel title="Udostępnianie" description="Open Graph oraz niezależne ustawienia X / Twitter.">
            <div className="space-y-5 p-5 sm:p-7">
              {inputFields
                .slice(2)
                .map(([k, l]) => textField(k, l, value, change, k === "image" ? current.image : undefined))}
            </div>
          </Panel>
          <Panel title="Indeksowanie i canonical">
            <div className="space-y-4 p-5 sm:p-7">
              <label className="flex items-start gap-3 text-sm font-semibold">
                <input
                  className="mt-1 accent-[#193027]"
                  type="checkbox"
                  checked={value.index}
                  disabled={page.kind === "album" && page.fallback.eligible === false}
                  onChange={(e) => change("index", e.target.checked)}
                />
                Zezwalaj na indeksowanie tej podstrony
              </label>
              {page.kind === "album" && page.fallback.eligible === false && (
                <p className="rounded-lg bg-[#f8efd9] p-3 text-xs leading-relaxed text-[#896421]">
                  Album nie posiada opublikowanych zdjęć.
                </p>
              )}
              {page.kind === "obituary" && (
                <p className="text-xs text-[#896421]">
                  Publikacja tej zgody zaktualizuje również ustawienie w rekordzie nekrologu. Upewnij się, że
                  rodzina akceptuje indeksowanie.
                </p>
              )}
              {page.kind === "service" && (
                <p className="text-xs text-[#896421]">
                  Włącz wyłącznie po zatwierdzeniu rzeczywistych treści klientki.
                </p>
              )}
              <p className="break-all text-sm">Canonical: {current.canonical}</p>
              <button className={subtleButton} type="button" onClick={() => setAdvanced(!advanced)}>
                {advanced ? "Ukryj" : "Pokaż"} ustawienia zaawansowane
              </button>
              {advanced && (
                <>
                  <Field
                    label="Inna strona kanoniczna"
                    hint="Zostaw automatyczny, chyba że podstrony faktycznie są równoważne."
                  >
                    <select
                      className={fieldClass}
                      value={value.canonicalPath ?? ""}
                      onChange={(e) => change("canonicalPath", e.target.value)}
                    >
                      <option value="">Automatyczny – {page.path}</option>
                      {pages
                        .filter((p) => p.path !== page.path)
                        .map((p) => (
                          <option key={p.id} value={p.path}>
                            {p.path}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={value.follow !== false}
                      onChange={(e) => change("follow", e.target.checked)}
                      className="accent-[#193027]"
                    />{" "}
                    Zezwalaj na śledzenie linków (follow)
                  </label>
                </>
              )}
            </div>
          </Panel>
        </div>
        <div className="space-y-5">
          <Preview m={current} domain={domain} path={page.path} />
          <Panel title="Health Check tej strony" description="Wyniki ostatniego audytu opublikowanej wersji.">
            <div className="space-y-3 p-5">
              {checks.length ? (
                checks.map((c) => (
                  <div
                    className="flex items-start justify-between gap-3 border-b border-[#e7e5df] pb-2 last:border-0"
                    key={c.id}
                  >
                    <span className="text-sm">{c.label}</span>
                    <Status value={c.status} />
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#6d756d]">Nie wykonano audytu tej strony.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e4dc] bg-[#f7f6f1] p-4 shadow-lg">
        <span className="text-xs text-[#67766a]">
          {dirty ? "Niezapisane zmiany" : draftOnly ? "Szkic zapisany" : "Brak niezapisanych zmian"}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            className={subtleButton}
            type="button"
            disabled={disabled}
            onClick={() => setConfirm("reset")}
          >
            Przywróć dziedziczenie
          </button>
          <button
            className={subtleButton}
            type="button"
            disabled={disabled}
            onClick={() => void save(page.id, value, false).catch(() => {})}
          >
            Zapisz szkic
          </button>
          <button
            className={primaryButton}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (value.index && !live.allowed) {
                setConfirm("index");
                return;
              }
              void save(page.id, value, true).catch(() => {});
            }}
          >
            Opublikuj SEO
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "reset" ? "Przywrócić dziedziczenie?" : "Zezwolić na indeksowanie?"}
        description={
          confirm === "reset"
            ? "Usunie indywidualne nadpisanie metadanych. Źródłowa zgoda na indeksowanie pozostanie bez zmian."
            : "Potwierdź gotowość treści, a w przypadku nekrologu zgodę rodziny."
        }
        confirmLabel={confirm === "reset" ? "Przywróć" : "Opublikuj"}
        busy={disabled}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          try {
            if (confirm === "reset") {
              await save(page.id, null, true);
              setValue(inherited);
            } else await save(page.id, value, true);
            setConfirm(null);
          } catch {}
        }}
      />
    </div>
  );
}
export default function Pages({
  pages,
  global,
  records,
  domain,
  production,
  selected,
  setSelected,
  save,
  result,
  disabled,
  indexing = false,
}: {
  pages: SeoPage[];
  global: SeoSettings;
  records: Record<string, SeoRecord<PageSeo>>;
  domain: string;
  production: boolean;
  selected: string;
  setSelected: (v: string) => void;
  save: SavePage;
  result: HealthResult | null;
  disabled: boolean;
  indexing?: boolean;
}) {
  const [q, setQ] = useState(""),
    [kind, setKind] = useState(""),
    [filter, setFilter] = useState(""),
    [limit, setLimit] = useState(25);
  const p = pages.find((p) => p.id === selected);
  if (p && !indexing)
    return (
      <Detail
        key={p.id}
        page={p}
        pages={pages}
        global={global}
        domain={domain}
        production={production}
        record={records[p.id]}
        save={save}
        back={() => setSelected("")}
        result={result}
        disabled={disabled}
      />
    );
  const list = pages.filter((p) => {
    const m = resolveMetadata(global, p.path, p.fallback, liveSeo(p, global, records), domain, production);
    return (
      (!kind || p.kind === kind) &&
      `${p.label} ${p.path}`.toLowerCase().includes(q.toLowerCase()) &&
      (!filter ||
        (filter === "index" && m.index) ||
        (filter === "noindex" && !m.index) ||
        (filter === "draft" &&
          records[p.id] &&
          JSON.stringify(records[p.id].draft) !== JSON.stringify(records[p.id].published)) ||
        (filter === "missing" && (!m.title || !m.description || !m.image)) ||
        (filter === "inherited" && !records[p.id]?.published))
    );
  });
  return (
    <Panel
      title={indexing ? "Indywidualna polityka indeksowania" : "Wszystkie podstrony"}
      description={`${pages.length} opublikowanych stron · lista automatycznie odzwierciedla katalog, albumy i nekrologi.`}
    >
      <div className="grid gap-3 border-b border-[#e6e4dc] p-4 md:grid-cols-[1fr_180px_200px]">
        <label className="relative">
          <TbSearch className="absolute left-3 top-3.5 text-[#8b978c]" />
          <input
            aria-label="Szukaj podstrony"
            className={`${fieldClass} pl-9`}
            placeholder="Nazwa lub adres…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(25);
            }}
          />
        </label>
        <select
          aria-label="Typ podstrony"
          className={fieldClass}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setLimit(25);
          }}
        >
          <option value="">Wszystkie typy</option>
          {Object.entries(kinds).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
        <select
          aria-label="Stan SEO"
          className={fieldClass}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setLimit(25);
          }}
        >
          <option value="">Wszystkie statusy</option>
          <option value="index">Efektywny index</option>
          <option value="noindex">Efektywny noindex</option>
          <option value="draft">Szkice</option>
          <option value="missing">Brak metadanych</option>
          <option value="inherited">Dziedziczone</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-[#f7f6f1] text-[10px] uppercase tracking-[.12em] text-[#67766a]">
            <tr>
              <th className="p-4">Podstrona</th>
              <th className="p-4">Title / opis / OG</th>
              <th className="p-4">Indeksowanie</th>
              <th className="p-4">Konfiguracja</th>
              <th className="p-4 text-right">Edycja</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((p) => {
              const m = resolveMetadata(
                global,
                p.path,
                p.fallback,
                liveSeo(p, global, records),
                domain,
                production,
              );
              const record = records[p.id];
              return (
                <tr key={p.id} className="border-t border-[#eeede7] hover:bg-[#faf9f5]">
                  <td className="max-w-[450px] p-4">
                    <button
                      type="button"
                      onClick={() => setSelected(p.id)}
                      className="text-left font-semibold text-[#193027] hover:underline"
                    >
                      {p.label}
                    </button>
                    <p className="mt-1 break-all text-xs text-[#69766b]">{p.path}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-wide text-[#987b52]">{kinds[p.kind]}</p>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-1">
                      {[
                        ["T", m.title],
                        ["D", m.description],
                        ["OG", m.image],
                      ].map(([l, v]) => (
                        <Status key={l} value={v ? "ok" : "warning"}>
                          {l}
                        </Status>
                      ))}
                    </div>
                  </td>
                  <td className="p-4">
                    <Status value={m.index ? "ok" : "neutral"}>{m.index ? "Index" : "Noindex"}</Status>
                    <p className="mt-1 text-xs text-[#68756b]">
                      {m.allowed ? "Zgoda indywidualna" : "Wyłączone indywidualnie"}
                    </p>
                  </td>
                  <td className="p-4">
                    <p className="text-xs font-medium">
                      {record?.published ? "Indywidualna" : "Dziedziczona"}
                    </p>
                    {record && JSON.stringify(record.draft) !== JSON.stringify(record.published) && (
                      <Status value="warning">Szkic</Status>
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                      <a
                        aria-label="Otwórz stronę"
                        className={subtleButton}
                        href={p.path}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <TbExternalLink />
                      </a>
                      <button type="button" className={subtleButton} onClick={() => setSelected(p.id)}>
                        <TbPencil /> SEO
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="p-8 text-center text-sm text-[#68756b]">Brak pasujących podstron.</p>}
      <div className="flex items-center justify-between gap-4 border-t border-[#e6e4dc] p-4 text-xs text-[#68756b]">
        <span>
          Wyświetlono {Math.min(limit, list.length)} z {list.length}
        </span>
        {list.length > limit && (
          <button type="button" className={subtleButton} onClick={() => setLimit((n) => n + 25)}>
            Pokaż więcej
          </button>
        )}
      </div>
    </Panel>
  );
}
