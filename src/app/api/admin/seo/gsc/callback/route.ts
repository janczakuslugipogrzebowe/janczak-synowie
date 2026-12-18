import { randomBytes } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { callbackPath, gsc, GscError, verifierCookie } from "@/lib/seo/gsc-oauth";

export const maxDuration = 60;
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};
// A cross-site redirect from Google cannot carry the Strict admin cookie.
// Load a first-party document, remove the query and finish with an authenticated POST.
export async function GET() {
  await connection();
  const nonce = randomBytes(24).toString("base64");
  return new Response(
    `<!doctype html><html lang="pl"><meta charset="utf-8"><title>Google Search Console</title>
  <body><p id="status">Łączenie z Google Search Console…</p>
  <noscript>Włącz JavaScript i rozpocznij połączenie ponownie.</noscript>
  <a href="/admin/seo?gsc=return">Wróć do integracji</a>
  <script nonce="${nonce}">
  (async()=>{
    const params=new URLSearchParams(location.search);
    history.replaceState(null,"",location.pathname);
    const response=await fetch(location.pathname,{method:"POST",credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({state:params.get("state"),code:params.get("code"),error:params.get("error")})});
    const result=await response.json();
    if(response.ok){location.replace("/admin/seo?gsc=return");return;}
    document.getElementById("status").textContent=result.error;
  })().catch(()=>{document.getElementById("status").textContent="Błąd połączenia. Wróć do integracji i spróbuj ponownie.";});
  </script></body></html>`,
    {
      headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
      },
    },
  );
}
export async function POST(req: NextRequest) {
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers });
  if (!isSameOrigin(req)) return fail("Niedozwolone pochodzenie.", 403);
  const uid = await getAdminUid();
  if (!uid) return fail("Sesja wygasła. Zaloguj się do panelu i rozpocznij połączenie ponownie.", 401);
  try {
    const client = gsc(req, uid);
    const verifier = req.cookies.get(verifierCookie)?.value ?? "";
    const body = await req.json();
    if (
      typeof body?.state !== "string" ||
      !client.valid(req.cookies.get(ADMIN_COOKIE)!.value, verifier, body.state)
    )
      return fail("Żądanie wygasło lub pochodzi z innej sesji. Rozpocznij połączenie ponownie.", 403);
    if (body.error || typeof body.code !== "string" || !body.code || body.code.length > 4096)
      return fail("Google nie udzielił dostępu. Sprawdź konto testowe i zgodę na odczyt Search Console.");
    await client.connect(body.code, verifier);
    const response = NextResponse.json({ ok: true }, { headers });
    response.cookies.set(verifierCookie, "", { path: callbackPath, maxAge: 0 });
    return response;
  } catch (e) {
    return fail(
      e instanceof GscError
        ? e.message
        : "Nie udało się połączyć z Google lub zapisać połączenia w Firestore.",
      502,
    );
  }
}
