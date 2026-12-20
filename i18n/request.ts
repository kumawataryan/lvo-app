import { getRequestConfig } from "next-intl/server";
import { lang } from "next/root-params";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

// One line per language. Each is loaded only for pages in that language.
const MESSAGES: Record<Locale, () => Promise<{ default: unknown }>> = {
  en: () => import("@/messages/en"),
  es: () => import("@/messages/es"),
  de: () => import("@/messages/de"),
  ja: () => import("@/messages/ja"),
  fr: () => import("@/messages/fr"),
  hi: () => import("@/messages/hi"),
  pt: () => import("@/messages/pt"),
  ru: () => import("@/messages/ru"),
  it: () => import("@/messages/it"),
  nl: () => import("@/messages/nl"),
};

// Tells next-intl which language and texts a request gets. The language is the [lang] part of the address.
export default getRequestConfig(async () => {
  const param = await lang();
  const locale = isLocale(param) ? param : defaultLocale;
  const messages = (await MESSAGES[locale]()).default as typeof import("@/messages/en").default;
  // Dates without a time zone of their own are shown in India's, where most visitors are, on the server and in the browser alike.
  return { locale, messages, timeZone: "Asia/Kolkata" };
});
