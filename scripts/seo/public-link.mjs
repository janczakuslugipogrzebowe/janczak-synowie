import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
// Conservative public-IP allowlist: IPv4 except special-use ranges, IPv6 global 2000::/3 except special ranges.
const blocked = new net.BlockList();
for (const [ip, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
])
  blocked.addSubnet(ip, prefix, "ipv4");
const globalV6 = new net.BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
for (const [ip, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
])
  blocked.addSubnet(ip, prefix, "ipv6");
export function publicIp(ip) {
  const family = net.isIP(ip);
  return family === 4
    ? !blocked.check(ip, "ipv4")
    : family === 6 && globalV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
}
export function validExternal(url) {
  return (
    ["http:", "https:"].includes(url.protocol) &&
    !url.username &&
    !url.password &&
    !url.port &&
    url.hostname.includes(".") &&
    !url.hostname.endsWith(".") &&
    !net.isIP(url.hostname) &&
    !url.hostname.endsWith(".local") &&
    !url.hostname.endsWith(".localhost") &&
    url.hostname !== "localhost"
  );
}
async function requestPinned(url, signal) {
  if (!validExternal(url)) throw new Error("Adres poza zakresem publicznych domen HTTP(S).");
  const ips = await Promise.race([
    lookup(url.hostname, { all: true, verbatim: true }),
    new Promise((_, reject) => {
      if (signal.aborted) reject(signal.reason);
      else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }),
  ]);
  if (!ips.length || ips.some((i) => !publicIp(i.address)))
    throw new Error("DNS wskazuje adres prywatny lub specjalny – zablokowano.");
  const ip = ips[0];
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        agent: false,
        signal,
        autoSelectFamily: false,
        lookup: (_host, options, cb) => {
          if (options.all) cb(null, [ip]);
          else cb(null, ip.address, ip.family);
        },
        headers: { "User-Agent": "Janczak-SEO-Audit/3.0 (link check)", Accept: "text/html,*/*;q=0.1" },
      },
      (res) => {
        const out = { status: res.statusCode || 0, location: res.headers.location };
        res.destroy();
        resolve(out);
      },
    );
    req.on("error", reject);
    req.end();
  });
}
export async function probeExternal(input, request = requestPinned) {
  let url = new URL(input);
  url.hash = "";
  const seen = new Set(),
    chain = [];
  const signal = AbortSignal.timeout(10000);
  try {
    for (let n = 0; n <= 5; n++) {
      if (!validExternal(url))
        return { status: "skip", detail: "Zablokowany adres/port lub cel przekierowania." };
      if (seen.has(url.href)) return { status: "error", detail: `Pętla przekierowań: ${chain.join(" → ")}` };
      seen.add(url.href);
      const r = await request(url, signal);
      chain.push(`${r.status} ${url.href}`);
      if ([301, 302, 303, 307, 308].includes(r.status)) {
        if (!r.location) return { status: "error", detail: chain.join(" → ") + " – brak Location" };
        url = new URL(r.location, url);
        url.hash = "";
        continue;
      }
      const detail = chain.join(" → ");
      if ([401, 403, 405, 429, 451, 503].includes(r.status))
        return { status: "skip", detail: detail + " – możliwa blokada automatu lub chwilowa niedostępność." };
      if (r.status >= 200 && r.status < 300) return { status: chain.length > 1 ? "warning" : "ok", detail };
      return {
        status: r.status === 404 || r.status === 410 || r.status >= 500 ? "error" : "warning",
        detail,
      };
    }
    return { status: "warning", detail: "Ponad 5 przekierowań: " + chain.join(" → ") };
  } catch (e) {
    const code = e?.code ?? "";
    return {
      status: /CERT|TLS|SSL/.test(code) ? "error" : "skip",
      detail: `${code ? code + ": " : ""}${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
