import { getRequestConfig } from "next-intl/server";
import { lang } from "next/root-params";

import { defaultLocale, isLocale } from "@/i18n/config";

// Tells next-intl which language and texts a request gets. The language is the [lang] part of the address.
export default getRequestConfig(async () => {
  const param = await lang();
  const locale = isLocale(param) ? param : defaultLocale;
  const messages = locale === "es" ? (await import("@/messages/es")).default : (await import("@/messages/en")).default;
  // Dates without a time zone of their own are shown in India's, where most visitors are, on the server and in the browser alike.
  return { locale, messages, timeZone: "Asia/Kolkata" };
});
