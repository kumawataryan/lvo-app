import { getLocale } from "next-intl/server";

import { localizeHref, type Locale } from "@/i18n/config";

/** In Server Components: an address in the visitor's language, e.g. `redirect(await localHref("/login"))`. */
export async function localHref(href: string): Promise<string> {
  return localizeHref(href, (await getLocale()) as Locale);
}
