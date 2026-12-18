"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  TbActivity,
  TbFiles,
  TbPhoto,
  TbWorld,
  TbCode,
  TbArrowsExchange,
  TbGauge,
  TbPlug,
  TbSettings,
  TbPlus,
  TbTrash,
} from "react-icons/tb";
import { useCmsEditor } from "@/components/admin/use-cms-editor";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import EditorState from "@/components/admin/editor-state";
import { Field, PageHeading, fieldClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import { notify } from "@/components/ui/toast-provider";
import { DEFAULT_SEO, parseSeo, type PageSeo, type SeoSettings } from "@/lib/seo/schema";
import type { SeoPage, SeoImageUse, SeoRecord, ImageSeo } from "@/lib/seo/registry-types";
import type { SiteSettings } from "@/lib/settings/schema";
import { resolveMetadata } from "@/lib/seo/resolve";
import Health, { type HealthResult } from "./seo/health";
import Pages, { liveSeo } from "./seo/pages";
import Images from "./seo/images";
import { Performance, Integrations } from "./seo/integrations";
import { External, Metric, Panel, Status, post } from "./seo/shared";
const tabs = [
  { id: "health", name: "Health Check", icon: TbActivity },
  { id: "pages", name: "Podstrony", icon: TbFiles },
  { id: "images", name: "Zdjęcia i ALT", icon: TbPhoto },
  { id: "indexing", name: "Indeksowanie", icon: TbWorld },
  { id: "local", name: "Schema i SEO lokalne", icon: TbCode },
  { id: "redirects", name: "Przekierowania", icon: TbArrowsExchange },
  { id: "performance", name: "Wydajność", icon: TbGauge },
  { id: "integrations", name: "Integracje", icon: TbPlug },
  { id: "settings", name: "Ustawienia", icon: TbSettings },
] as const;
type Tab = (typeof tabs)[number]["id"];
type Props = {
  domain: string;
  production: boolean;
  pages: SeoPage[];
  images: SeoImageUse[];
  initialPages: Record<string, SeoRecord<PageSeo>>;
  initialImages: Record<string, SeoRecord<ImageSeo>>;
  company: SiteSettings;
  gscConfigured: boolean;
  psiConfigured: boolean;
};
export default function SeoEditor({
  domain,
  production,
  pages,
  images,
  initialPages,
  initialImages,
  company,
  gscConfigured,
  psiConfigured,
}: Props) {
  const router = useRouter();
  const ed = useCmsEditor("/api/admin/seo", DEFAULT_SEO, parseSeo);
  const search = useSearchParams();
  const [tab, setTab] = useState<Tab>(search.get("gsc") === "return" ? "integrations" : "health"),
    [selected, setSelected] = useState(""),
    [imageSelected, setImageSelected] = useState(""),
    [confirm, setConfirm] = useState(false),
    [health, setHealth] = useState<HealthResult | null>(null),
    [stale, setStale] = useState(false),
    [busy, setBusy] = useState(false);
  const [pageRecords, setPageRecords] = useState(initialPages),
    [imageRecords, setImageRecords] = useState(initialImages);
  const pageRef = useRef(initialPages),
    imageRef = useRef(initialImages),
    saving = useRef(false);
  const go = (t: Tab) => {
    setTab(t);
    setSelected("");
    setImageSelected("");
  };
  const editPage = (path: string) => {
    const p = pages.find((p) => p.path === path);
    if (p) {
      setTab("pages");
      setSelected(p.id);
    }
  };
  const editImage = (key: string) => {
    setTab("images");
    setImageSelected(key);
  };
  async function save<T extends PageSeo | ImageSeo>(
    type: "pages" | "images",
    key: string,
    value: T | null,
    publish: boolean,
  ) {
    if (saving.current) throw new Error("Zapis w toku.");
    saving.current = true;
    setBusy(true);
    try {
      const current = (type === "pages" ? pageRef.current : imageRef.current)[key];
      const { record } = await post<{ record: SeoRecord<T> }>("/api/admin/seo/records", {
        type,
        key,
        value,
        revision: current?.revision ?? "initial",
        publish,
      });
      if (type === "pages") {
        const next = { ...pageRef.current, [key]: record as SeoRecord<PageSeo> };
        pageRef.current = next;
        setPageRecords(next);
      } else {
        const next = { ...imageRef.current, [key]: record as SeoRecord<ImageSeo> };
        imageRef.current = next;
        setImageRecords(next);
      }
      if (publish) {
        setStale(true);
        if (type === "pages") router.refresh();
      }
      notify.success(
        publish ? "Opublikowano SEO" : "Zapisano szkic",
        publish
          ? "Zmiana została zapisana w opublikowanych danych."
          : "Witryna publiczna nie została zmieniona.",
      );
    } catch (e) {
      notify.error("Nie udało się zapisać", e instanceof Error ? e.message : "Błąd zapisu");
      throw e;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const savePage = (key: string, v: PageSeo | null, p: boolean) => save("pages", key, v, p);
  const saveImage = (key: string, v: ImageSeo | null, p: boolean) => save("images", key, v, p);
  const field = (
    k: keyof Pick<
      SeoSettings,
      | "siteName"
      | "title"
      | "description"
      | "image"
      | "imageAlt"
      | "logo"
      | "favicon"
      | "titleTemplate"
      | "openingHours"
      | "verification"
      | "businessProfile"
      | "area"
      | "latitude"
      | "longitude"
    >,
    label: string,
    hint?: string,
  ) => (
    <Field key={k} label={label} hint={hint}>
      {k === "description" ? (
        <textarea
          className={fieldClass}
          rows={3}
          value={ed.draft[k] ?? ""}
          onChange={(e) => ed.update(k, e.target.value)}
        />
      ) : (
        <input
          className={fieldClass}
          value={ed.draft[k] ?? ""}
          onChange={(e) => ed.update(k, e.target.value)}
        />
      )}
    </Field>
  );
  const saveGlobal = async (publish: boolean) => {
    await ed.save(publish);
    if (publish) setStale(true);
  };
  const footer = (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e4dc] bg-[#f7f6f1] p-4 shadow-lg">
      <span className="text-xs text-[#68756b]">
        {ed.unsaved
          ? "Niezapisane ustawienia globalne"
          : ed.unpublished
            ? "Szkic oczekuje na publikację"
            : "Konfiguracja opublikowana"}
      </span>
      <div className="flex gap-2">
        <button
          className={subtleButton}
          type="button"
          disabled={ed.busy}
          onClick={() => void saveGlobal(false)}
        >
          Zapisz szkic
        </button>
        <button
          className={primaryButton}
          type="button"
          disabled={ed.busy}
          onClick={() => {
            if (ed.draft.enabled && !ed.published.enabled) setConfirm(true);
            else void saveGlobal(true);
          }}
        >
          Opublikuj
        </button>
      </div>
    </div>
  );
  const allowed = pages.filter(
    (p) =>
      resolveMetadata(
        ed.published,
        p.path,
        p.fallback,
        liveSeo(p, ed.published, pageRecords),
        domain,
        production,
      ).allowed,
  ).length;
  const effective = production && ed.published.enabled;
  const schema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": domain + "/#business",
    name: company.companyName,
    url: domain,
    description: company.companyDescription,
    telephone: company.primaryPhone,
    address: {
      "@type": "PostalAddress",
      streetAddress: company.addressLine,
      addressLocality: company.postalCity.replace(/^\d{2}-\d{3}\s*/, ""),
      postalCode: company.postalCity.match(/^\d{2}-\d{3}/)?.[0],
      addressCountry: "PL",
    },
    ...(company.email ? { email: company.email } : {}),
    ...(ed.draft.logo ? { logo: ed.draft.logo } : {}),
    ...(ed.draft.latitude && ed.draft.longitude
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: Number(ed.draft.latitude),
            longitude: Number(ed.draft.longitude),
          },
        }
      : {}),
    ...(ed.draft.area
      ? {
          areaServed: ed.draft.area
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }
      : {}),
    ...(ed.draft.openingHours ? { openingHours: ed.draft.openingHours.split(";").map((s) => s.trim()) } : {}),
    ...(ed.draft.businessProfile ? { sameAs: [ed.draft.businessProfile] } : {}),
  };
  const rules = ed.draft.redirects ?? [];
  const aliases = pages.flatMap((p) => (p.aliases ?? []).map((from) => ({ from, to: p.path })));
  return (
    <main id="main" className="min-w-0 pb-8">
      <PageHeading
        eyebrow="Widoczność witryny / Centrum SEO"
        title="SEO"
        description="Audyt techniczny, metadane, zdjęcia i kontrola widoczności całej witryny."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Status value={effective ? "ok" : "neutral"}>
            {effective ? "Indeksowanie produkcji włączone" : "Tryb noindex"}
          </Status>
          <External href={domain}>Witryna</External>
        </div>
      </PageHeading>
      <EditorState phase={ed.phase} error={ed.error} retry={ed.retry} />
      {ed.phase === "ready" && (
        <>
          <nav
            aria-label="Moduły SEO"
            className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-[#e6e4dc] bg-white p-2 shadow-sm"
          >
            {tabs.map(({ id, name, icon: Icon }) => (
              <button
                type="button"
                aria-current={tab === id ? "page" : undefined}
                key={id}
                onClick={() => go(id)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${tab === id ? "bg-[#193027] text-white shadow-sm" : "text-[#526356] hover:bg-[#f1efe7] hover:text-[#193027]"}`}
              >
                <Icon size={19} className={tab === id ? "text-[#e4c894]" : "text-[#9b8052]"} />
                {name}
              </button>
            ))}
          </nav>
          {domain !== "https://www.janczak-synowie.pl" && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-[#e5d4ad] bg-[#fbf6e8] p-4 text-sm leading-relaxed text-[#84642b]"
            >
              <strong>Nieprawidłowa domena kanoniczna:</strong> {domain}. Zmień NEXT_PUBLIC_SITE_URL w
              lokalnym .env.local i konfiguracji Vercel na https://www.janczak-synowie.pl, następnie
              zrestartuj aplikację. Indeksowanie produkcji pozostaje zablokowane.
            </div>
          )}
          <div className={tab === "health" ? "" : "hidden"}>
            <Health
              pages={pages}
              images={images}
              imageRecords={imageRecords}
              domain={domain}
              result={health}
              setResult={(r) => {
                setHealth(r);
                setStale(false);
              }}
              editPage={editPage}
              editImage={editImage}
              stale={stale}
            />
          </div>
          {tab === "pages" && (
            <Pages
              pages={pages}
              global={ed.published}
              records={pageRecords}
              domain={domain}
              production={production}
              selected={selected}
              setSelected={setSelected}
              save={savePage}
              result={health}
              disabled={busy}
            />
          )}
          <div className={tab === "images" ? "" : "hidden"}>
            <Images
              images={images}
              records={imageRecords}
              save={saveImage}
              selected={imageSelected}
              disabled={busy}
            />
            {imageSelected && (
              <button className={`${subtleButton} mt-4`} type="button" onClick={() => setImageSelected("")}>
                Pokaż wszystkie zdjęcia
              </button>
            )}
          </div>
          {tab === "indexing" && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric
                  label="Zgoda indywidualna"
                  value={`${allowed}/${pages.length}`}
                  detail="Przed uwzględnieniem blokady globalnej"
                />
                <Metric
                  label="Efektywny index"
                  value={effective ? allowed : 0}
                  detail="Zgodnie z opublikowaną konfiguracją"
                />
                <Metric label="Stan Google" value="—" detail="Sprawdź URL Inspection w Integracjach" />
              </div>
              <Panel
                title="Globalna polityka indeksowania"
                description="Środowiska Preview i Development nie mogą zostać zaindeksowane przez przełączenie tego pola."
              >
                <div className="space-y-5 p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <label className="flex items-center gap-3 font-semibold">
                        <input
                          type="checkbox"
                          checked={ed.draft.enabled}
                          onChange={(e) => ed.update("enabled", e.target.checked)}
                          className="size-5 accent-[#193027]"
                        />{" "}
                        Zezwalaj na indeksowanie produkcji
                      </label>
                      <p className="mt-2 text-xs text-[#68756b]">
                        Włącz dopiero po akceptacji treści klientki i usunięciu mockupów.
                      </p>
                    </div>
                    <Status value={effective ? "ok" : "neutral"}>{effective ? "Index" : "Noindex"}</Status>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    <External href={`${domain}/robots.txt`}>Robots.txt</External>
                    <External href={`${domain}/sitemap.xml`}>Sitemap.xml</External>
                  </div>
                </div>
              </Panel>
              {footer}
              <Pages
                pages={pages}
                global={ed.published}
                records={pageRecords}
                domain={domain}
                production={production}
                selected=""
                setSelected={(id) => {
                  setTab("pages");
                  setSelected(id);
                }}
                save={savePage}
                result={health}
                disabled={busy}
                indexing
              />
            </div>
          )}
          {tab === "settings" && (
            <div className="space-y-5">
              <div className="grid items-start gap-5 xl:grid-cols-2">
                <Panel title="Domyślne metadane" description="Wartości zapasowe dla wszystkich podstron.">
                  <div className="space-y-5 p-5 sm:p-7">
                    {field("siteName", "Nazwa witryny")}
                    {field("title", "Domyślny tytuł")}
                    {field("description", "Domyślny opis")}
                    {field(
                      "titleTemplate",
                      "Szablon tytułów",
                      "%s = nazwa podstrony, %brand% = nazwa witryny",
                    )}
                  </div>
                </Panel>
                <Panel title="Marka i udostępnianie">
                  <div className="space-y-5 p-5 sm:p-7">
                    {field(
                      "image",
                      "Domyślna grafika Open Graph",
                      "Ścieżka lokalna lub publiczny URL Vercel Blob",
                    )}
                    {field("imageAlt", "ALT grafiki OG")}
                    {field("logo", "Logo do danych strukturalnych")}
                    {field("favicon", "Favicon")}
                    {field(
                      "verification",
                      "Kod weryfikacyjny Google",
                      "Opcjonalny – preferowana weryfikacja DNS TXT",
                    )}
                  </div>
                </Panel>
              </div>
              {footer}
            </div>
          )}
          {tab === "local" && (
            <div className="space-y-5">
              <div className="grid items-start gap-5 xl:grid-cols-2">
                <Panel title="Dane firmy" description="Wspólne dane z istniejącego rekordu Firma i kontakt.">
                  <div className="space-y-4 p-5 sm:p-7">
                    {[
                      ["Firma", company.companyName],
                      ["Adres", `${company.addressLine}, ${company.postalCity}`],
                      ["Telefon", company.primaryPhone],
                      ["E-mail", company.email || "Nie podano"],
                    ].map(([n, v]) => (
                      <div className="border-b border-[#e6e4dc] pb-3" key={n}>
                        <p className="text-xs text-[#68756b]">{n}</p>
                        <p className="mt-1 text-sm font-semibold">{v}</p>
                      </div>
                    ))}
                    <Link href="/admin/company" className={subtleButton}>
                      Edytuj dane firmy
                    </Link>
                  </div>
                </Panel>
                <Panel
                  title="SEO lokalne"
                  description="Podawaj wyłącznie potwierdzone informacje o rzeczywistej działalności."
                >
                  <div className="space-y-5 p-5 sm:p-7">
                    {field("area", "Obszar obsługi", "Miejscowości oddzielone przecinkiem")}
                    {field("businessProfile", "Link do wizytówki Google")}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {field("latitude", "Szerokość geograficzna")}
                      {field("longitude", "Długość geograficzna")}
                    </div>
                    {field(
                      "openingHours",
                      "Godziny placówki",
                      "Np. Mo-Fr 09:00-17:00; Sa 09:00-13:00. Nie myl z całodobowym telefonem.",
                    )}
                  </div>
                </Panel>
              </div>
              <Panel
                title="Dane strukturalne – LocalBusiness"
                description="Podgląd podstawowych danych szkicu. Publiczny generator dodaje również WebSite, profile społecznościowe i dane usług."
              >
                <pre className="m-5 max-h-[480px] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[#193027] p-5 text-xs leading-relaxed text-[#e2e8de]">
                  {JSON.stringify(schema, null, 2)}
                </pre>
                <div className="flex flex-wrap gap-4 px-5 pb-5">
                  <External href="https://validator.schema.org/">Walidator Schema.org</External>
                  <External href="https://search.google.com/test/rich-results">Rich Results Test</External>
                </div>
              </Panel>
              {footer}
            </div>
          )}
          {tab === "redirects" && (
            <div className="space-y-5">
              <Panel
                title="Przekierowania ręczne"
                description="Trwałe przekierowanie 308 ze starej, nieużywanej ścieżki na rzeczywistą podstronę. Aktywna treść ma pierwszeństwo."
                action={
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => ed.update("redirects", [...rules, { from: "", to: "/", status: 308 }])}
                  >
                    <TbPlus /> Dodaj
                  </button>
                }
              >
                <div className="space-y-3 p-5">
                  {rules.map((r, i) => (
                    <div
                      className="grid items-end gap-3 rounded-lg border border-[#e6e4dc] bg-[#faf9f5] p-4 md:grid-cols-[1fr_1fr_auto]"
                      key={i}
                    >
                      <Field label="Poprzednia ścieżka">
                        <input
                          className={fieldClass}
                          value={r.from}
                          placeholder="/stary-adres"
                          onChange={(e) =>
                            ed.update(
                              "redirects",
                              rules.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)),
                            )
                          }
                        />
                      </Field>
                      <Field label="Cel 308">
                        <select
                          className={fieldClass}
                          value={r.to}
                          onChange={(e) =>
                            ed.update(
                              "redirects",
                              rules.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)),
                            )
                          }
                        >
                          {pages.map((p) => (
                            <option key={p.id} value={p.path}>
                              {p.path}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <button
                        className={subtleButton}
                        type="button"
                        aria-label="Usuń przekierowanie"
                        onClick={() =>
                          ed.update(
                            "redirects",
                            rules.filter((_, j) => i !== j),
                          )
                        }
                      >
                        <TbTrash />
                      </button>
                    </div>
                  ))}
                  {!rules.length && (
                    <p className="text-sm text-[#68756b]">Nie dodano ręcznych przekierowań.</p>
                  )}
                </div>
              </Panel>
              <Panel
                title="Automatyczna historia adresów"
                description="Zachowane adresy usług, wynikające z aktualnego katalogu."
              >
                <div className="divide-y divide-[#e6e4dc] px-5">
                  {aliases.map((r) => (
                    <div
                      className="grid items-center gap-2 py-4 text-sm md:grid-cols-[1fr_auto_1fr_auto]"
                      key={r.from}
                    >
                      <span className="break-all">{r.from}</span>
                      <TbArrowsExchange />
                      <span className="break-all font-semibold">{r.to}</span>
                      <Status value="neutral">Automatyczne</Status>
                    </div>
                  ))}
                  {!aliases.length && (
                    <p className="py-5 text-sm text-[#68756b]">Brak historycznych adresów usług.</p>
                  )}
                </div>
              </Panel>
              {footer}
            </div>
          )}
          {tab === "performance" && <Performance pages={pages} configured={psiConfigured} />}
          {tab === "integrations" && (
            <Integrations pages={pages} configured={gscConfigured} unsaved={ed.unsaved} />
          )}
        </>
      )}
      <ConfirmDialog
        open={confirm}
        title="Włączyć indeksowanie produkcji?"
        description="Potwierdź gotowość rzeczywistych treści klientki. Google może zacząć indeksować dopuszczone strony."
        confirmLabel="Opublikuj"
        busy={ed.busy}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          await saveGlobal(true);
          setConfirm(false);
        }}
      />
    </main>
  );
}
