// The languages the site speaks. English pages keep their plain addresses ("/sets"); every other language lives
// under its own prefix ("/es/sets"). next.config.ts maps the plain addresses onto app/[lang] without a proxy call.
export const locales = ["en", "es", "de", "ja", "fr", "hi", "pt", "ru", "it", "nl"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** Remembers the language someone picked, so plain links (emails, sign-in callbacks) come back in it. Read in next.config.ts. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** The name of each language, written in that language, for the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", es: "Español", de: "Deutsch", ja: "日本語", fr: "Français", hi: "हिन्दी", pt: "Português", ru: "Русский", it: "Italiano", nl: "Nederlands" };

/** The tag Open Graph wants for each language. */
export const OG_LOCALES: Record<Locale, string> = { en: "en_US", es: "es_ES", de: "de_DE", ja: "ja_JP", fr: "fr_FR", hi: "hi_IN", pt: "pt_BR", ru: "ru_RU", it: "it_IT", nl: "nl_NL" };

/** Texts only ever read on the server (the long legal pages). They are not sent to the browser. */
export const SERVER_ONLY_NAMESPACES: readonly string[] = ["legal"];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

const PREFIX = new RegExp(`^/(${locales.join("|")})(?=/|$)`);
// Addresses that are the same in every language: the API, build files and plain files.
const SHARED = /^\/(?:api|_next)(?:\/|$)|\.(?:png|jpe?g|gif|webp|svg|ico|mp4|mp3|json|txt|xml|js|css|pdf|webmanifest)$/i;

/** The language an address is written in: "/es/sets" → "es", "/sets" → "en". */
export function pathLocale(pathname: string): Locale {
  return (PREFIX.exec(pathname)?.[1] as Locale | undefined) ?? defaultLocale;
}

/** An address without its language: "/es/sets" → "/sets", "/es" → "/". Query and hash are kept. */
export function stripLocale(href: string): string {
  const rest = href.replace(PREFIX, "");
  return rest === href ? href : rest.startsWith("/") ? rest : `/${rest}`;
}

/**
 * The same page in the given language: ("/sets", "es") → "/es/sets". Safe to call twice, and on an address that is
 * already in another language. Outside links, the API and files are returned unchanged.
 */
export function localizeHref(href: string, locale: Locale): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [, path = "/", tail = ""] = /^([^?#]*)(.*)$/.exec(href) ?? [];
  if (SHARED.test(path)) return href;
  const plain = stripLocale(path);
  if (locale === defaultLocale) return `${plain}${tail}`;
  return `/${locale}${plain === "/" ? "" : plain}${tail}`;
}

/** In the browser, outside React: the language of the page on screen. */
export function browserLocale(): Locale {
  return typeof window === "undefined" ? defaultLocale : pathLocale(window.location.pathname);
}

/** In the browser, outside React: an address in the language of the page on screen. For `window.location` changes. */
export function browserHref(href: string): string {
  return localizeHref(href, browserLocale());
}

/** In the browser: the address on screen without its language, for comparing with "/search" and the like. */
export function browserPathname(): string {
  return stripLocale(window.location.pathname);
}
