import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, getAdminUid } from "@/lib/admin/session";
import { isSameOrigin } from "@/lib/admin/origin";
import { callbackPath, flowSeconds, gsc, GscError, verifierCookie } from "@/lib/seo/gsc-oauth";

const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "Niedozwolone pochodzenie." }, 403);
  const uid = await getAdminUid();
  if (!uid) return reply({ error: "Zaloguj się ponownie do panelu." }, 401);
  try {
    const client = gsc(req, uid);
    const action = (await req.json())?.action;
    if (action === "status") return reply({ connected: await client.connected(), property: client.property });
    if (action === "start") {
      const { url, verifier } = client.begin(req.cookies.get(ADMIN_COOKIE)!.value);
      const response = reply({ url });
      response.cookies.set(verifierCookie, verifier, {
        httpOnly: true,
        secure: client.origin.startsWith("https:"),
        sameSite: "strict",
        path: callbackPath,
        maxAge: flowSeconds,
      });
      return response;
    }
    if (action === "disconnect") {
      await client.disconnect();
      const response = reply({ connected: false });
      response.cookies.set(verifierCookie, "", { path: callbackPath, maxAge: 0 });
      return response;
    }
    return reply({ error: "Nieznana operacja." }, 400);
  } catch (e) {
    return reply(
      {
        error:
          e instanceof GscError ? e.message : "Nie udało się odczytać lub zapisać połączenia w Firestore.",
      },
      502,
    );
  }
}
