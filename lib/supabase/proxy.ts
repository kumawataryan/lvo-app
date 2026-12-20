import { createHmac, timingSafeEqual } from "node:crypto";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { localizeHref, pathLocale, stripLocale, type Locale } from "@/i18n/config";

// The two texts this file can answer an API call with. Kept here so the proxy doesn't load every text of the site.
const TEXTS: Record<Locale, { signedOut: string; deviceLimit: string }> = {
  en: { signedOut: "You were signed out from another device.", deviceLimit: "This account is already signed in on 2 devices." },
  es: { signedOut: "Se cerró tu sesión desde otro dispositivo.", deviceLimit: "Esta cuenta ya tiene la sesión iniciada en 2 dispositivos." },
  de: { signedOut: "Du wurdest von einem anderen Gerät abgemeldet.", deviceLimit: "Dieses Konto ist bereits auf 2 Geräten angemeldet." },
  ja: { signedOut: "別のデバイスからログアウトされました。", deviceLimit: "このアカウントはすでに2台のデバイスでログイン中です。" },
  fr: { signedOut: "Vous avez été déconnecté depuis un autre appareil.", deviceLimit: "Ce compte est déjà connecté sur 2 appareils." },
  pt: { signedOut: "Sua sessão foi encerrada em outro dispositivo.", deviceLimit: "Esta conta já está conectada em 2 dispositivos." },
  ru: { signedOut: "Вы вышли из аккаунта на другом устройстве.", deviceLimit: "В этот аккаунт уже вошли на 2 устройствах." },
  it: { signedOut: "La tua sessione è stata chiusa da un altro dispositivo.", deviceLimit: "Questo account ha già effettuato l’accesso su 2 dispositivi." },
  nl: { signedOut: "Je bent uitgelogd vanaf een ander apparaat.", deviceLimit: "Dit account is al op 2 apparaten ingelogd." },
  hi: { signedOut: "आपको किसी दूसरे डिवाइस से साइन आउट कर दिया गया।", deviceLimit: "यह अकाउंट पहले से 2 डिवाइस पर साइन इन है।" },
};

/** The language of the page: its own address, or for an API call the address of the page that made it. */
function languageOf(request: NextRequest, isApi: boolean): Locale {
  if (!isApi) return pathLocale(request.nextUrl.pathname);
  try {
    return pathLocale(new URL(request.headers.get("referer") ?? "").pathname);
  } catch {
    return "en";
  }
}

/**
 * An account can be signed in on 2 devices at a time (see the device_limit migration). A device that passed the
 * check is remembered in a signed cookie for a minute, so most requests skip the database call.
 */
const DEVICE_COOKIE = "ld-device";
const DEVICE_OK_SECONDS = 60;

function signDevice(value: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createHmac("sha256", key).update(value).digest("base64url") : null;
}

function devicePassed(cookie: string | undefined, sessionId: string) {
  const [id, expires, signature] = cookie?.split(".") ?? [];
  if (id !== sessionId || !signature || !(Number(expires) > Date.now())) return false;
  const expected = signDevice(`${id}.${expires}`);
  return Boolean(expected && expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature)));
}

export async function refreshAuthSession(request: NextRequest) {
  // Signed-out visitors have no session to refresh.
  if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const sessionId = typeof claims?.session_id === "string" ? claims.session_id : null;
  // Admins test on many devices, so the limit doesn't apply to them.
  if (!claims?.sub || !sessionId || (claims.app_metadata as { role?: unknown } | undefined)?.role === "admin") return response;
  if (devicePassed(request.cookies.get(DEVICE_COOKIE)?.value, sessionId)) return response;

  const { data: status, error } = await supabase.rpc("device_status");
  // If the check itself fails, let the request through: a database hiccup must not lock everyone out.
  if (error || (status !== "over_limit" && status !== "gone")) {
    const expires = Date.now() + DEVICE_OK_SECONDS * 1000;
    const signature = error ? null : signDevice(`${sessionId}.${expires}`);
    if (signature) response.cookies.set(DEVICE_COOKIE, `${sessionId}.${expires}.${signature}`, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: DEVICE_OK_SECONDS });
    return response;
  }

  const { search } = request.nextUrl;
  // The address without its language: "/es/devices" is the devices screen too.
  const pathname = stripLocale(request.nextUrl.pathname);
  const isApi = pathname.startsWith("/api/");
  const locale = languageOf(request, isApi);

  // This sign-in was ended from another device: forget it here too.
  if (status === "gone") {
    const signedOut = isApi
      ? NextResponse.json({ error: TEXTS[locale].signedOut, code: "signed_out" }, { status: 401 })
      : NextResponse.redirect(new URL(localizeHref("/login?reason=signed-out", locale), request.url));
    request.cookies.getAll().forEach(({ name }) => { if (name.startsWith("sb-")) signedOut.cookies.delete(name); });
    return signedOut;
  }

  // Both slots are taken. Only the devices screen (to free a slot) and the sign-in callbacks stay open.
  if (pathname === "/devices" || pathname.startsWith("/auth/")) return response;
  const blocked = isApi
    ? NextResponse.json({ error: TEXTS[locale].deviceLimit, code: "device_limit" }, { status: 403 })
    : NextResponse.redirect(new URL(localizeHref(`/devices?next=${encodeURIComponent(request.nextUrl.pathname + search)}`, locale), request.url));
  // A session refreshed during this request must still reach the browser.
  response.cookies.getAll().forEach((cookie) => blocked.cookies.set(cookie));
  return blocked;
}
