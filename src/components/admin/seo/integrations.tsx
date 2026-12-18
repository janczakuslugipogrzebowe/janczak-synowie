"use client";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useEffect, useState } from "react";
import { TbChartBar, TbRefresh, TbExternalLink } from "react-icons/tb";
import { Field, fieldClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import type { SeoPage } from "@/lib/seo/registry-types";
import { External, Metric, Panel, Status, post } from "./shared";
type MetricRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
type SearchData = {
  start: string;
  end: string;
  total: MetricRow | null;
  queries: MetricRow[];
  pages: MetricRow[];
};
type Inspection = {
  verdict?: string;
  coverageState?: string;
  indexingState?: string;
  robotsTxtState?: string;
  pageFetchState?: string;
  lastCrawlTime?: string;
  googleCanonical?: string;
  userCanonical?: string;
};
type Speed = {
  url: string;
  strategy: string;
  at: string;
  performance: number | null;
  seo: number | null;
  lcp: string | null;
  cls: string | null;
  tbt: string | null;
  field: Record<string, { percentile?: number; category?: string }> | null;
};
const pct = (v: number | null) => (v === null ? "—" : Math.round(v * 100));
export function Performance({ pages, configured }: { pages: SeoPage[]; configured: boolean }) {
  const [id, setId] = useState(pages[0]?.id ?? ""),
    [strategy, setStrategy] = useState("mobile"),
    [result, setResult] = useState<Speed | null>(null),
    [previous, setPrevious] = useState<Speed | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run() {
    setBusy(true);
    setError("");
    try {
      const next = await post<Speed>("/api/admin/seo/performance", { id, strategy });
      setPrevious(result?.url === next.url && result.strategy === next.strategy ? result : null);
      setResult(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Błąd pomiaru.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Panel
        title="PageSpeed Insights"
        description="Rzeczywisty pomiar z API Google dla publicznej domeny, a nie lokalnego serwera."
        action={
          <Status value={configured ? "ok" : "warning"}>
            {configured ? "Klucz API ustawiony" : "Bez klucza – limit publiczny"}
          </Status>
        }
      >
        <div className="grid items-end gap-4 p-5 md:grid-cols-[1fr_160px_auto]">
          <Field label="Podstrona">
            <select className={fieldClass} value={id} onChange={(e) => setId(e.target.value)}>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} · {p.path}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Urządzenie">
            <select className={fieldClass} value={strategy} onChange={(e) => setStrategy(e.target.value)}>
              <option value="mobile">Mobile</option>
              <option value="desktop">Desktop</option>
            </select>
          </Field>
          <button type="button" className={primaryButton} disabled={busy || !id} onClick={() => void run()}>
            <TbRefresh />
            {busy ? "Pomiar…" : "Uruchom pomiar"}
          </button>
        </div>
        {error && (
          <p role="alert" className="m-5 rounded-lg bg-[#fbe6e5] p-4 text-sm text-[#a73b37]">
            {error}
          </p>
        )}
      </Panel>
      {result && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric
            label="Performance"
            value={pct(result.performance)}
            detail={
              previous?.performance != null && result.performance != null
                ? `Zmiana: ${Math.round((result.performance - previous.performance) * 100)} pkt`
                : `${result.strategy} · Lighthouse`
            }
          />
          <Metric
            label="SEO Lighthouse"
            value={pct(result.seo)}
            detail="Ocena laboratoryjna, nie ranking Google"
          />
          <Metric label="LCP" value={result.lcp ?? "—"} detail="Laboratoryjne ładowanie głównej treści" />
          <Metric label="CLS" value={result.cls ?? "—"} detail={`TBT: ${result.tbt ?? "brak danych"}`} />
        </div>
      )}
      <Panel
        title="Core Web Vitals – rzeczywiste wizyty"
        description={
          result
            ? `${result.url} · ${new Date(result.at).toLocaleString("pl-PL")}`
            : "Dane CrUX pojawią się po pomiarze, jeśli Google dysponuje wystarczającą liczbą wizyt."
        }
      >
        <div className="grid gap-4 p-5 md:grid-cols-3">
          {(
            [
              ["LARGEST_CONTENTFUL_PAINT_MS", "LCP", "≤ 2,5 s", (v: number) => `${(v / 1000).toFixed(2)} s`],
              ["INTERACTION_TO_NEXT_PAINT", "INP", "≤ 200 ms", (v: number) => `${v} ms`],
              ["CUMULATIVE_LAYOUT_SHIFT_SCORE", "CLS", "≤ 0,1", (v: number) => (v / 100).toFixed(2)],
            ] as const
          ).map(([k, label, target, format]) => {
            const v = result?.field?.[k];
            return (
              <div className="rounded-lg border border-[#e6e4dc] p-4" key={k}>
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-2 font-display text-3xl">
                  {v?.percentile != null ? format(v.percentile) : "—"}
                </p>
                <p className="mt-2 text-xs text-[#68756b]">
                  Cel {target} · {v?.category ?? "Brak danych"}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
const oauthEndpoint = "/api/admin/seo/gsc";
type Connection = { connected: boolean; property: string };
export function Integrations({
  pages,
  configured,
  unsaved,
}: {
  pages: SeoPage[];
  configured: boolean;
  unsaved: boolean;
}) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [operation, setOperation] = useState("");
  const connected = connection?.connected === true;
  const [data, setData] = useState<SearchData | null>(null),
    [inspection, setInspection] = useState<Inspection | null>(null),
    [id, setId] = useState(pages[0]?.id ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!configured) return;
    let active = true;
    post<Connection>(oauthEndpoint, { action: "status" })
      .then((status) => {
        if (active) setConnection(status);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Błąd połączenia.");
      });
    return () => {
      active = false;
    };
  }, [configured]);
  async function change(action: "start" | "disconnect") {
    setError("");
    setOperation(action);
    try {
      if (action === "start") {
        const { url } = await post<{ url: string }>(oauthEndpoint, { action });
        window.location.assign(url);
        return;
      }
      await post(oauthEndpoint, { action });
      setData(null);
      setInspection(null);
      setConnection((previous) => (previous ? { ...previous, connected: false } : null));
      setOperation("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Błąd połączenia.");
      setOperation("");
    }
  }
  const waiting = configured && !connection && !error;
  const locked = busy || !!operation || waiting;
  async function run(inspect: boolean) {
    setBusy(true);
    setError("");
    try {
      if (inspect) {
        setInspection(null);
        const v = await post<{ inspection: Inspection | null }>("/api/admin/seo/search-console", { id });
        if (!v.inspection) throw new Error("Google nie zwrócił stanu indeksowania dla tego adresu.");
        setInspection(v.inspection);
      } else setData(await post<SearchData>("/api/admin/seo/search-console", {}));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Błąd Google.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <ConfirmDialog
        open={disconnectOpen}
        title="Rozłączyć Search Console?"
        description="Panel usunie token tylko z tego środowiska. Zgoda na koncie Google pozostanie aktywna."
        confirmLabel="Rozłącz"
        busy={operation === "disconnect"}
        onCancel={() => setDisconnectOpen(false)}
        onConfirm={async () => {
          await change("disconnect");
          setDisconnectOpen(false);
        }}
      />
      <Panel
        title="Google Search Console"
        description="Skuteczność wyszukiwania i stan adresów znany Google."
        action={
          <Status value={connected ? "ok" : waiting ? "neutral" : "warning"}>
            {!configured
              ? "Brak konfiguracji"
              : waiting
                ? "Sprawdzanie…"
                : connected
                  ? "Połączenie zapisane"
                  : connection
                    ? "Niepołączono"
                    : "Błąd połączenia"}
          </Status>
        }
      >
        <div className="space-y-4 p-5">
          <p className="text-sm leading-relaxed text-[#526356]">
            {!configured
              ? "Ustaw GSC_CLIENT_ID, GSC_CLIENT_SECRET i GSC_PROPERTY na serwerze."
              : connected
                ? `${connection?.property} · Dostęp tylko do odczytu. Połączenie dotyczy tego środowiska.`
                : "Wybierz konto Google z dostępem do domeny janczak-synowie.pl. Panel poprosi o dostęp tylko do odczytu."}
          </p>
          {configured && unsaved && (
            <p className="text-sm text-[#896421]">Zapisz zmiany SEO przed przejściem do Google.</p>
          )}
          <div className="flex flex-wrap gap-3">
            {configured && (
              <button
                type="button"
                className={connected ? subtleButton : primaryButton}
                disabled={locked || unsaved}
                onClick={() => void change("start")}
              >
                {operation === "start"
                  ? "Przekierowanie…"
                  : connected
                    ? "Połącz ponownie"
                    : "Połącz z Google"}
              </button>
            )}
            {connected && (
              <button
                type="button"
                className={subtleButton}
                disabled={locked}
                onClick={() => setDisconnectOpen(true)}
              >
                {operation === "disconnect" ? "Rozłączanie…" : "Rozłącz"}
              </button>
            )}
            <button
              type="button"
              className={primaryButton}
              disabled={locked || !connected}
              onClick={() => void run(false)}
            >
              <TbChartBar />
              {busy ? "Pobieranie…" : "Pobierz wyniki z 28 dni"}
            </button>
            <External href="https://search.google.com/search-console/">Otwórz Search Console</External>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-[#fbe6e5] p-4 text-sm text-[#a73b37]">
              {error}
            </p>
          )}
        </div>
      </Panel>
      {data && (
        <>
          <p className="text-xs text-[#68756b]">
            Okres {data.start} – {data.end}
          </p>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Metric label="Kliknięcia" value={data.total?.clicks ?? "—"} detail="Wyszukiwarka Google" />
            <Metric
              label="Wyświetlenia"
              value={data.total?.impressions ?? "—"}
              detail="Wyszukiwarka Google"
            />
            <Metric
              label="CTR"
              value={data.total ? `${(data.total.ctr * 100).toFixed(1)}%` : "—"}
              detail="Udział kliknięć"
            />
            <Metric
              label="Śr. pozycja"
              value={data.total?.position.toFixed(1) ?? "—"}
              detail="Średnia raportowana przez Google"
            />
          </div>
          {(
            [
              ["Najczęstsze zapytania", data.queries],
              ["Podstrony", data.pages],
            ] as const
          ).map(([title, rows]) => (
            <Panel key={title} title={title}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-[#f7f6f1]">
                    <tr>
                      <th className="p-3">Zapytanie / URL</th>
                      <th className="p-3">Kliknięcia</th>
                      <th className="p-3">Wyświetlenia</th>
                      <th className="p-3">CTR</th>
                      <th className="p-3">Pozycja</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr className="border-t border-[#e6e4dc]" key={i}>
                        <td className="break-all p-3">{r.keys?.join(" ")}</td>
                        <td className="p-3">{r.clicks}</td>
                        <td className="p-3">{r.impressions}</td>
                        <td className="p-3">{(r.ctr * 100).toFixed(1)}%</td>
                        <td className="p-3">{r.position.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className="p-5 text-sm text-[#68756b]">Google nie zwrócił danych.</p>}
            </Panel>
          ))}
        </>
      )}
      <Panel
        title="URL Inspection"
        description="Stan ostatniej wersji znanej Google. Nie jest to test aktualnego HTML na żywo."
      >
        <div className="space-y-4 p-5">
          <div className="grid items-end gap-3 md:grid-cols-[1fr_auto]">
            <Field label="Adres">
              <select
                className={fieldClass}
                disabled={locked}
                value={id}
                onChange={(e) => {
                  setId(e.target.value);
                  setInspection(null);
                }}
              >
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.path}
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="button"
              disabled={locked || !connected || !id}
              className={primaryButton}
              onClick={() => void run(true)}
            >
              Sprawdź w Google
            </button>
          </div>
          {inspection &&
            Object.entries(inspection)
              .filter(
                ([k, v]) =>
                  [
                    "verdict",
                    "coverageState",
                    "indexingState",
                    "robotsTxtState",
                    "pageFetchState",
                    "lastCrawlTime",
                    "googleCanonical",
                    "userCanonical",
                  ].includes(k) && typeof v === "string",
              )
              .map(([k, v]) => (
                <div className="grid gap-1 border-b border-[#e6e4dc] pb-3 text-sm sm:grid-cols-2" key={k}>
                  <span className="font-semibold">{k}</span>
                  <span className="break-all">{String(v)}</span>
                </div>
              ))}
        </div>
      </Panel>
      <Panel title="Narzędzia zewnętrzne">
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {[
            ["Google Business Profile", "https://business.google.com/"],
            ["Rich Results Test", "https://search.google.com/test/rich-results"],
            ["Schema Markup Validator", "https://validator.schema.org/"],
            ["PageSpeed Insights", "https://pagespeed.web.dev/"],
          ].map(([n, url]) => (
            <External key={n} href={url}>
              {n}
            </External>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t border-[#e6e4dc] p-5 text-xs text-[#68756b]">
          <TbExternalLink />
          Wizytówka Google jest zarządzana zewnętrznie. GA4 nie jest aktywowane przez ten moduł.
        </div>
      </Panel>
    </div>
  );
}
