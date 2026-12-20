import { createTranslator, type Messages, type NamespaceKeys, type NestedKeyOf } from "next-intl";

import { LOCALE_COOKIE, defaultLocale, isLocale, pathLocale, type Locale } from "@/i18n/config";
import en from "@/messages/en";
import de from "@/messages/de";
import es from "@/messages/es";
import fr from "@/messages/fr";
import hi from "@/messages/hi";
import it from "@/messages/it";
import ja from "@/messages/ja";
import nl from "@/messages/nl";
import pt from "@/messages/pt";
import ru from "@/messages/ru";

// Texts for API routes (app/api). They are outside app/[lang], so the language comes from the page that made the call.

const MESSAGES: Record<Locale, Messages> = { en, es: es as Messages, de: de as Messages, ja: ja as Messages, fr: fr as Messages, hi: hi as Messages, pt: pt as Messages, ru: ru as Messages, it: it as Messages, nl: nl as Messages };

/** The language of the page that called this API route: its address ("/es/sets") is in the Referer header. */
export function requestLocale(request: Request): Locale {
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return pathLocale(new URL(referer).pathname);
    } catch {
      // Not an address: fall through to the cookie.
    }
  }
  const picked = new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`).exec(request.headers.get("cookie") ?? "")?.[1];
  return isLocale(picked) ? picked : defaultLocale;
}

/** `getTranslations` for API routes: `const t = apiTranslator(request, "api"); return Response.json({ error: t("signInAgain") })`. */
export function apiTranslator<Namespace extends NamespaceKeys<Messages, NestedKeyOf<Messages>>>(request: Request, namespace: Namespace) {
  const locale = requestLocale(request);
  return createTranslator<Messages, Namespace>({ locale, messages: MESSAGES[locale], namespace });
}
