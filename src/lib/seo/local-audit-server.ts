import "server-only";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import type { AuditCheck } from "./audit-types";
export type LocalMode = "browser" | "lighthouse" | "external" | "schema" | "status";
export type LocalResult = { checks: AuditCheck[]; schemas?: string[]; failed?: boolean };
export function localAuditAllowed(request: Request) {
  // Even if a production environment variable is accidentally set, never launch a browser on Vercel.
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.SEO_LOCAL_AUDIT !== "1") return false;
  try {
    const u = new URL(request.url);
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}
export function localCheck(
  path: string,
  id: string,
  group: string,
  status: AuditCheck["status"],
  label: string,
  detail: string,
): AuditCheck {
  return { path, id: `${id}:${path}`, group, status, label, detail };
}
export async function executeLocal(mode: LocalMode, data: unknown): Promise<LocalResult> {
  // Separate process avoids bundling browser tooling into Next or requiring it on Vercel.
  // JSON via stdin (Windows command-line length limit, no interpolation or shell).
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, [resolve(process.cwd(), "scripts/seo/local-runner.mjs"), mode], {
      cwd: process.cwd(),
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const chunks: Buffer[] = [];
    let size = 0,
      stderr = "",
      finished = false;
    const finish = (error?: Error, value?: LocalResult) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolveResult(value!);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(new Error("Przekroczono limit 105 s procesu lokalnego."));
    }, 105000);
    child.on("error", (e) => finish(e));
    child.stdout.on("data", (b: Buffer) => {
      size += b.length;
      if (size > 4_000_000) {
        child.kill();
        finish(new Error("Przekroczono limit raportu."));
      } else chunks.push(b);
    });
    child.stderr.on("data", (b: Buffer) => {
      if (stderr.length < 2000) stderr += b.toString();
    });
    child.stdin.on("error", (e) => finish(e));
    child.on("close", (code) => {
      if (finished) return;
      try {
        if (code !== 0) throw new Error(`Proces zakończony kodem ${code}. ${stderr.slice(0, 1000)}`);
        const value = JSON.parse(Buffer.concat(chunks).toString("utf8")) as LocalResult;
        if (!Array.isArray(value.checks)) throw new Error("Nieprawidłowy raport.");
        finish(undefined, value);
      } catch (e) {
        finish(e instanceof Error ? e : new Error("Nieprawidłowy raport."));
      }
    });
    child.stdin.end(JSON.stringify(data));
  });
}
let vocabularyCache: { at: number; value: Promise<unknown> } | undefined;
export function getSchemaVocabulary(): Promise<unknown> {
  if (vocabularyCache && Date.now() - vocabularyCache.at < 3600000) return vocabularyCache.value;
  const value = (async () => {
    try {
      const response = await fetch("https://schema.org/version/latest/schemaorg-current-https.jsonld", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || !response.body) return null;
      const reader = response.body.getReader(),
        chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 12_000_000) return null;
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      const json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      return Array.isArray(json?.["@graph"]) ? json : null;
    } catch {
      return null;
    }
  })();
  vocabularyCache = { at: Date.now(), value };
  return value;
}
export async function cruxChecks(
  path: string,
  canonical: string,
  strategy: "mobile" | "desktop",
): Promise<AuditCheck[]> {
  const key = process.env.GOOGLE_CRUX_API_KEY;
  const group = "Core Web Vitals – dane użytkowników";
  const add = (id: string, status: AuditCheck["status"], label: string, detail: string) =>
    localCheck(path, `crux-${strategy}-${id}`, group, status, label, detail);
  if (!key)
    return [
      add(
        "config",
        "skip",
        `CrUX · ${strategy}`,
        "Brak GOOGLE_CRUX_API_KEY. Dane użytkowników nie są mierzone na localhost.",
      ),
    ];
  try {
    const u = new URL("https://chromeuxreport.googleapis.com/v1/records:queryRecord");
    u.searchParams.set("key", key);
    const response = await fetch(u, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: canonical,
        formFactor: strategy === "mobile" ? "PHONE" : "DESKTOP",
        metrics: ["largest_contentful_paint", "interaction_to_next_paint", "cumulative_layout_shift"],
      }),
    });
    if (!response.ok)
      return [
        add(
          "response",
          "skip",
          `CrUX · ${strategy}`,
          response.status === 404
            ? "Brak wystarczających danych dla adresu publicznego. Nie jest to błąd SEO."
            : `HTTP ${response.status} · sprawdź klucz, API lub limity.`,
        ),
      ];
    const record = (await response.json()).record;
    const metrics = record?.metrics ?? {};
    const period = record?.collectionPeriod;
    return (
      [
        ["largest_contentful_paint", "LCP", 2500, "ms"],
        ["interaction_to_next_paint", "INP", 200, "ms"],
        ["cumulative_layout_shift", "CLS", 0.1, ""],
      ] as const
    ).map(([id, name, limit, unit]) => {
      const raw = metrics[id]?.percentiles?.p75;
      const n = raw === undefined || raw === null ? NaN : Number(raw);
      return add(
        id,
        !Number.isFinite(n) ? "skip" : n <= limit ? "ok" : "warning",
        `${name} p75 · ${strategy}`,
        Number.isFinite(n)
          ? `${n} ${unit} · dane rzeczywistych użytkowników domeny publicznej, nie lokalnej. Okres: ${period ? JSON.stringify(period) : "ostatnie 28 dni"}`
          : "Brak danych p75 dla metryki.",
      );
    });
  } catch {
    return [add("response", "skip", `CrUX · ${strategy}`, "Nie udało się odczytać danych API Google.")];
  }
}
