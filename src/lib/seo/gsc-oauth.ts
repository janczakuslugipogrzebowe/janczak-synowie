import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { cmsDb } from "@/lib/firebase/admin";
import { EXPECTED_SITE_URL } from "./site-url";

const scope = "https://www.googleapis.com/auth/webmasters.readonly";
export const callbackPath = "/api/admin/seo/gsc/callback";
export const verifierCookie = "janczak_gsc_pkce";
export const flowSeconds = 600;
const local = "http://localhost:3000";
export class GscError extends Error {}
export function gscOrigin(request: Request) {
  const origin = new URL(request.url).origin;
  if (origin === EXPECTED_SITE_URL && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production"))
    return origin;
  if (origin === local && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "development"))
    return origin;
  throw new GscError("Otwórz panel przez http://localhost:3000 lub https://www.janczak-synowie.pl.");
}
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");
export function gsc(request: Request, uid: string) {
  const origin = gscOrigin(request);
  const redirect_uri = origin + callbackPath;
  const client_id = process.env.GSC_CLIENT_ID?.trim();
  const client_secret = process.env.GSC_CLIENT_SECRET?.trim();
  const property = process.env.GSC_PROPERTY?.trim() || "sc-domain:janczak-synowie.pl";
  if (!client_id || !client_secret)
    throw new GscError("Ustaw GSC_CLIENT_ID i GSC_CLIENT_SECRET na serwerze.");
  if (!["sc-domain:janczak-synowie.pl", EXPECTED_SITE_URL + "/"].includes(property))
    throw new GscError("Sprawdź GSC_PROPERTY. Dla domeny użyj sc-domain:janczak-synowie.pl.");
  const keyId = hash(JSON.stringify([origin, uid, property, client_id]));
  const key = Buffer.from(hkdfSync("sha256", client_secret, keyId, "janczak/gsc/token/v1", 32));
  const ref = cmsDb().collection("privateGscOAuth").doc(keyId);
  const credentials = { client_id, client_secret };
  function state(session: string, verifier: string, at: string) {
    return (
      at +
      "." +
      createHmac("sha256", credentials.client_secret)
        .update(JSON.stringify(["gsc-state-v1", keyId, session, verifier, at]))
        .digest("base64url")
    );
  }
  function begin(session: string) {
    const verifier = randomBytes(48).toString("base64url");
    const params = new URLSearchParams({
      client_id: credentials.client_id,
      redirect_uri,
      scope,
      response_type: "code",
      access_type: "offline",
      prompt: "select_account consent",
      state: state(session, verifier, String(Date.now())),
      code_challenge_method: "S256",
      code_challenge: hash(verifier),
    });
    return { verifier, url: "https://accounts.google.com/o/oauth2/v2/auth?" + params };
  }
  function valid(session: string, verifier: string, received: string) {
    if (!session || !/^[\w-]{64}$/.test(verifier) || !/^\d{13}\.[\w-]{43}$/.test(received)) return false;
    const at = received.split(".")[0];
    const age = Date.now() - Number(at);
    return (
      age >= 0 &&
      age <= flowSeconds * 1000 &&
      timingSafeEqual(Buffer.from(received), Buffer.from(state(session, verifier, at)))
    );
  }
  async function exchange(fields: Record<string, string>) {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ ...credentials, ...fields }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    const data = await r.json();
    if (data.error === "invalid_grant")
      throw new GscError("Zgoda lub kod wygasły. Połącz ponownie z Google.");
    if (data.error === "invalid_client") throw new GscError("Sprawdź identyfikator i sekret klienta OAuth.");
    if (!r.ok || typeof data.access_token !== "string" || !data.access_token)
      throw new GscError("Google nie wydał tokenu. Spróbuj ponownie.");
    if (typeof data.scope === "string" && !data.scope.split(" ").includes(scope))
      throw new GscError("Brak zgody na odczyt danych Search Console.");
    return {
      access: data.access_token as string,
      refresh: typeof data.refresh_token === "string" ? (data.refresh_token as string) : null,
    };
  }
  function encrypt(token: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
  }
  async function read() {
    const doc = await ref.get();
    if (!doc.exists) return null;
    try {
      const payload = Buffer.from(doc.get("sealed"), "base64");
      const decipher = createDecipheriv("aes-256-gcm", key, payload.subarray(0, 12));
      decipher.setAuthTag(payload.subarray(12, 28));
      const token = Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8");
      return { token, version: doc.updateTime };
    } catch {
      throw new GscError("Nie można odczytać zapisanego połączenia. Połącz ponownie z Google.");
    }
  }
  async function connect(code: string, verifier: string) {
    const tokens = await exchange({
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      redirect_uri,
    });
    if (!tokens.refresh)
      throw new GscError("Brak dostępu offline. Połącz ponownie i zatwierdź zgodę Google.");
    const site = await fetch(
      "https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(property),
      {
        headers: { Authorization: "Bearer " + tokens.access },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      },
    );
    if (site.status === 403 || site.status === 404)
      throw new GscError(
        "Sprawdź dostęp wybranego konta do " + property + " i włączenie Search Console API.",
      );
    if (!site.ok)
      throw new GscError("Sprawdzenie dostępu do domeny nie powiodło się (HTTP " + site.status + ").");
    const info = await site.json();
    if (
      info.siteUrl !== property ||
      !["siteOwner", "siteFullUser", "siteRestrictedUser"].includes(info.permissionLevel)
    )
      throw new GscError("Konto Google nie ma dostępu do " + property + ".");
    await ref.set({ sealed: encrypt(tokens.refresh), connectedAt: new Date() });
  }
  async function access() {
    const stored = await read();
    if (!stored) throw new GscError("Najpierw połącz konto Google.");
    const tokens = await exchange({ grant_type: "refresh_token", refresh_token: stored.token });
    if (tokens.refresh && tokens.refresh !== stored.token && stored.version)
      await ref.update({ sealed: encrypt(tokens.refresh) }, { lastUpdateTime: stored.version });
    return tokens.access;
  }
  return {
    property,
    origin,
    begin,
    valid,
    connect,
    access,
    connected: async () => Boolean(await read()),
    disconnect: () => ref.delete(),
  };
}
