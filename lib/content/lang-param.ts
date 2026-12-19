import { browserLocale, defaultLocale, isLocale, type Locale } from "@/i18n/config";

// The public content API (/api/templates, /api/categories, /api/sets) is answered by the CDN, so the language has
// to be part of the address: the same address must always give the same answer. English has no parameter.

/** In the browser: the API address for the language of the page on screen ("/api/sets" → "/api/sets?lang=es"). */
export function withContentLang(path: string): string {
  const locale = browserLocale();
  return locale === defaultLocale ? path : `${path}${path.includes("?") ? "&" : "?"}lang=${locale}`;
}

/**
 * In an API route: reads `lang` and takes it out of the parameters, so the route's own checks don't see it.
 * Null when it is not a language the site has (English is asked for by leaving it out).
 */
export function takeContentLang(params: URLSearchParams): Locale | null {
  const values = params.getAll("lang");
  params.delete("lang");
  if (!values.length) return defaultLocale;
  return values.length === 1 && isLocale(values[0]) && values[0] !== defaultLocale ? values[0] : null;
}
