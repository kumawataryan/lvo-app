import type { Metadata } from "next";

import { OG_LOCALES, defaultLocale, localizeHref, locales, type Locale } from "@/i18n/config";

export const SITE_NAME = "Lovely";
export const SITE_SHORT_NAME = "Lovely";
export const SITE_DESCRIPTION = "Premium art and craft templates for calm, easy making.";
const SITE_DESCRIPTIONS: Record<Locale, string> = { en: SITE_DESCRIPTION, es: "Plantillas premium de arte y manualidades para crear con calma y sin complicaciones.", de: "Hochwertige Bastel- und Kreativvorlagen für entspanntes, einfaches Basteln.", ja: "ゆったり楽しく作れる、上質なアートと工作のテンプレート。", fr: "Des modèles d'art et d'activités manuelles de qualité pour créer sereinement, en toute simplicité.", hi: "आराम से और आसानी से क्राफ्ट बनाने के लिए प्रीमियम आर्ट और क्राफ्ट टेम्पलेट।", pt: "Moldes premium de arte e atividades manuais para criar com calma e sem complicação.", ru: "Премиальные шаблоны для творчества и поделок: мастерите спокойно и без хлопот.", it: "Modelli premium di arte e lavoretti per creare con calma e senza complicazioni.", nl: "Premium sjablonen voor tekenen en knutselen, voor rustig en makkelijk maken." };
// The public address of the site. Canonical links and share cards always point here, also from preview
// deployments and localhost, so a shared preview link never becomes the address search engines remember.
// NEXT_PUBLIC_SITE_URL overrides it (e.g. for a staging domain).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.lovely.diy").replace(/\/$/, "");
export const METADATA_BASE = new URL(SITE_URL);

/**
 * Whether search engines may list the site. Off for now: every page says noindex, nofollow and robots.txt asks
 * crawlers to stay away. The sitemap is still built, ready for the day this is switched on.
 */
export const SITE_INDEXABLE = false;
export const ROBOTS = SITE_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false };

// The share card drawn by app/opengraph-image.tsx. Pages without a picture of their own use it.
const DEFAULT_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME, type: "image/png" };

type PageMeta = {
  /** Short page title, e.g. "Sets". The site name is added after it. Leave out for the home page. */
  title?: string;
  /** Used exactly as written, with no site name added. Wins over `title`. */
  absoluteTitle?: string;
  description?: string;
  /** Path of the page, e.g. "/sets". Gives the canonical link and og:url. */
  path?: string;
  /** Full address of a picture for the share card. */
  image?: string | null;
  type?: "website" | "article";
  /** The language of the page: `await getLocale()`. Gives the address in that language and links to the other ones. */
  locale?: Locale;
};

/** Title, description, canonical link, Open Graph and Twitter tags for one page, so every page shares the same shape. */
export function pageMeta({ title, absoluteTitle, description, path, image, type = "website", locale = defaultLocale }: PageMeta = {}): Metadata {
  description ??= SITE_DESCRIPTIONS[locale];
  const fullTitle = absoluteTitle ?? (title ? `${title} | ${SITE_SHORT_NAME}` : SITE_NAME);
  const images = [image?.startsWith("http") ? { url: image, alt: absoluteTitle ?? title ?? SITE_NAME } : DEFAULT_IMAGE];
  const address = (language: Locale) => { const local = localizeHref(path ?? "/", language); return `${SITE_URL}${local === "/" ? "" : local}`; };
  const url = path ? address(locale) : undefined;
  // The same page in each language, so search engines show the right one.
  const languages = path ? { ...Object.fromEntries(locales.map((language) => [language, address(language)])), "x-default": address(defaultLocale) } : undefined;
  return {
    ...(absoluteTitle ? { title: { absolute: absoluteTitle } } : title ? { title } : {}),
    description,
    alternates: url ? { canonical: url, languages } : undefined,
    openGraph: { type, siteName: SITE_NAME, locale: OG_LOCALES[locale], title: fullTitle, description, url, images },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: images.map((item) => item.url) },
  };
}
