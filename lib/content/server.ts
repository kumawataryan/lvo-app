import "server-only";

import { getLocale } from "next-intl/server";

import { localizeContent } from "@/lib/content/localize";

/** In a page or layout: database content in the visitor's language. `await localized(getCachedSets())`. */
export async function localized<T>(value: T | Promise<T>): Promise<T> {
  const [content, locale] = await Promise.all([value, getLocale()]);
  return localizeContent(content, locale);
}
