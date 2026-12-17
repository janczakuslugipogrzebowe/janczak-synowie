export type ManualRedirect = { from: string; to: string; status: 308 };
export const publicPath = (s: unknown): s is string =>
  typeof s === "string" &&
  s.length <= 220 &&
  /^\/(?:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)?$/.test(s) &&
  !/^\/(?:admin|api|_next)(?:\/|$)/.test(s);
export function parseRedirects(value: unknown): ManualRedirect[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 200)
    throw new Error("Nieprawidłowa lista przekierowań (limit 200).");
  const result: ManualRedirect[] = value.map((r) => {
    if (
      !r ||
      !publicPath(r.from) ||
      !publicPath(r.to) ||
      r.from === "/" ||
      r.from === r.to ||
      r.status !== 308
    )
      throw new Error("Nieprawidłowe przekierowanie. Użyj dwóch różnych wewnętrznych ścieżek.");
    return { from: r.from, to: r.to, status: r.status };
  });
  const sources = new Set(result.map((r) => r.from));
  if (sources.size !== result.length || result.some((r) => sources.has(r.to)))
    throw new Error("Duplikat, pętla lub łańcuch przekierowań.");
  return result;
}
